import type { JsonWebKey } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  readOidcConfig,
  safeReturnPath,
  shouldUseSecureCookie,
  verifyRs256TokenWithJwks,
  type OidcFlowCookie,
} from "@/lib/oidc";
import { isBkStaff, mapOidcRolesToRiasecRole } from "@/lib/rbac";
import {
  createSessionCookieValue,
  OIDC_FLOW_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  verifySignedPayload,
} from "@/lib/session";

function forbiddenResponse(request: NextRequest, message: string, issuerUrl: string) {
  const acceptsHtml = request.headers.get("accept")?.includes("text/html") ?? true;
  if (!acceptsHtml) {
    return NextResponse.json({ error: message }, { status: 403 });
  }
  const escaped = message
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Akses Ditolak | RIASEC SMK Tiara Nusa One</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F7F6F1;color:#182820;font-family:system-ui,-apple-system,sans-serif;padding:24px}
    .card{max-width:460px;width:100%;background:#fff;border:1px solid #D9E1D9;border-radius:18px;padding:28px;box-shadow:0 16px 34px -24px rgba(11,81,70,.28)}
    .badge{display:inline-block;padding:4px 10px;border-radius:999px;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;font-size:12px;font-weight:700}
    h1{margin:14px 0 8px;font-size:22px}
    p{margin:0 0 20px;color:#415249;font-size:14px;line-height:1.6}
    .actions{display:flex;gap:10px;flex-wrap:wrap}
    a{display:inline-flex;align-items:center;padding:10px 16px;border-radius:999px;text-decoration:none;font-size:13px;font-weight:600}
    .primary{background:#0B5146;color:#fff}
    .secondary{background:#F7F6F1;color:#0B5146;border:1px solid #D9E1D9}
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">403 · Akses Ditolak</span>
    <h1>Akses RIASEC tidak diizinkan</h1>
    <p>${escaped}</p>
    <div class="actions">
      <a class="primary" href="${issuerUrl}/modul">Kembali ke Humanis Insight</a>
      <a class="secondary" href="/">Beranda RIASEC</a>
    </div>
  </main>
</body>
</html>`;

  return new NextResponse(html, {
    status: 403,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

type JwksDoc = { keys: Array<JsonWebKey & { kid?: string; alg?: string }> };
const JWKS_TTL_MS = 10 * 60 * 1000;
let jwksCache: { uri: string; data: JwksDoc; expiresAt: number } | null = null;

async function fetchJwks(uri: string, forceRefresh = false): Promise<JwksDoc> {
  if (!forceRefresh && jwksCache && jwksCache.uri === uri && jwksCache.expiresAt > Date.now()) {
    return jwksCache.data;
  }
  const res = await fetch(uri, { cache: "no-store" });
  if (!res.ok) throw new Error("jwks_error");
  const data = (await res.json()) as JwksDoc;
  jwksCache = { uri, data, expiresAt: Date.now() + JWKS_TTL_MS };
  return data;
}

export async function GET(request: NextRequest) {
  const oidc = readOidcConfig();
  if (!oidc) {
    return NextResponse.redirect(new URL("/?error=oidc_belum_siap", request.nextUrl.origin));
  }

  const oidcError = request.nextUrl.searchParams.get("error");
  if (oidcError) {
    return NextResponse.redirect(
      new URL(`/?error=${encodeURIComponent(oidcError)}`, oidc.origin),
    );
  }

  const code = request.nextUrl.searchParams.get("code")?.trim();
  const state = request.nextUrl.searchParams.get("state")?.trim();
  const cookieStore = await cookies();
  const flowRaw = cookieStore.get(OIDC_FLOW_COOKIE_NAME)?.value;
  const flow = verifySignedPayload<OidcFlowCookie>(flowRaw);

  if (!code || !state || !flow || flow.expires <= Date.now() || flow.state !== state) {
    const res = NextResponse.redirect(new URL("/?error=sesi_sso_tidak_valid", oidc.origin));
    res.cookies.delete(OIDC_FLOW_COOKIE_NAME);
    return res;
  }

  let tokenBody: Record<string, unknown>;
  let jwks: JwksDoc;
  try {
    const [tokenRes, jwksDoc] = await Promise.all([
      fetch(`${oidc.issuer}/api/oidc/token`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: `${oidc.origin}/api/auth/callback`,
          client_id: oidc.clientId,
          code_verifier: flow.verifier,
        }),
        cache: "no-store",
      }),
      fetchJwks(oidc.jwksUri),
    ]);
    if (!tokenRes.ok) {
      const res = NextResponse.redirect(new URL("/?error=penukaran_token_gagal", oidc.origin));
      res.cookies.delete(OIDC_FLOW_COOKIE_NAME);
      return res;
    }
    tokenBody = (await tokenRes.json()) as Record<string, unknown>;
    jwks = jwksDoc;
  } catch {
    const res = NextResponse.redirect(new URL("/?error=idp_tidak_terjangkau", oidc.origin));
    res.cookies.delete(OIDC_FLOW_COOKIE_NAME);
    return res;
  }

  const idToken = typeof tokenBody.id_token === "string" ? tokenBody.id_token : "";
  const accessToken = typeof tokenBody.access_token === "string" ? tokenBody.access_token : "";
  if (!idToken) {
    const res = NextResponse.redirect(new URL("/?error=id_token_kosong", oidc.origin));
    res.cookies.delete(OIDC_FLOW_COOKIE_NAME);
    return res;
  }

  let claims = verifyRs256TokenWithJwks(idToken, jwks, {
    issuer: oidc.issuer,
    audience: oidc.clientId,
    nonce: flow.nonce,
  });
  if (!claims) {
    try {
      jwks = await fetchJwks(oidc.jwksUri, true);
      claims = verifyRs256TokenWithJwks(idToken, jwks, {
        issuer: oidc.issuer,
        audience: oidc.clientId,
        nonce: flow.nonce,
      });
    } catch {
      claims = null;
    }
  }
  if (!claims || typeof claims.sub !== "string") {
    const res = NextResponse.redirect(new URL("/?error=verifikasi_token_gagal", oidc.origin));
    res.cookies.delete(OIDC_FLOW_COOKIE_NAME);
    return res;
  }

  let rolesClaim = claims.roles;
  let displayName = typeof claims.name === "string" ? claims.name : "Pengguna Sekolah";
  let nipClaim = typeof claims.nip === "string" ? claims.nip : undefined;
  let nisClaim =
    typeof claims.studentId === "string"
      ? claims.studentId
      : typeof claims.nis === "string"
        ? claims.nis
        : undefined;
  let usernameClaim =
    typeof claims.preferred_username === "string" ? claims.preferred_username : undefined;

  if ((!Array.isArray(rolesClaim) || (!nisClaim && !nipClaim)) && accessToken) {
    try {
      const uiRes = await fetch(`${oidc.issuer}/api/oidc/userinfo`, {
        headers: { authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      if (uiRes.ok) {
        const ui = (await uiRes.json()) as Record<string, unknown>;
        if (!Array.isArray(rolesClaim) && Array.isArray(ui.roles)) rolesClaim = ui.roles;
        if (typeof ui.name === "string" && ui.name) displayName = ui.name;
        if (!nipClaim && typeof ui.nip === "string") nipClaim = ui.nip;
        if (!nisClaim && typeof ui.studentId === "string") nisClaim = ui.studentId;
        if (!nisClaim && typeof ui.nis === "string") nisClaim = ui.nis;
        if (!usernameClaim && typeof ui.preferred_username === "string") {
          usernameClaim = ui.preferred_username;
        }
      }
    } catch {
      // Gunakan klaim ID Token yang sudah terverifikasi.
    }
  }

  const role = mapOidcRolesToRiasecRole(rolesClaim);
  if (!role) {
    const res = forbiddenResponse(
      request,
      "Akun Anda tidak memiliki hak akses ke aplikasi RIASEC (khusus Siswa, Guru BK, Kepala Sekolah, dan Admin).",
      oidc.issuer,
    );
    res.cookies.delete(OIDC_FLOW_COOKIE_NAME);
    return res;
  }

  const sessionToken = createSessionCookieValue({
    sub: claims.sub,
    name: displayName,
    nis: nisClaim,
    nip: nipClaim,
    username: usernameClaim,
    role,
    auth: "sso",
  });

  const requestedReturn = safeReturnPath(flow.returnTo, "/");
  let destination = requestedReturn;
  if (destination === "/" || destination === "/masuk") {
    destination = isBkStaff(role) ? "/bk" : "/asesmen";
  } else if (destination.startsWith("/bk") && !isBkStaff(role)) {
    destination = "/asesmen";
  }

  const response = NextResponse.redirect(new URL(destination, oidc.origin));
  response.cookies.delete(OIDC_FLOW_COOKIE_NAME);
  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(oidc.origin),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}
