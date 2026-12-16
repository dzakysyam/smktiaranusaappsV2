import type { JsonWebKey } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { normalisasiPeran, punyaIzin } from "@/domain/akses";
import { aktorDariSesi, bolehMasuk } from "@/lib/aktor";
import { readOidcConfig, safeReturnPath, verifyRs256TokenWithJwks, type OidcFlowCookie, shouldUseSecureCookie } from "@/lib/oidc";
import {
  createSessionCookieValue,
  OIDC_FLOW_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  verifySignedPayload,
  type PrestaSession,
} from "@/lib/session";
import { ambilStore } from "@/lib/store";

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function halamanDitolak(request: NextRequest, message: string, issuerUrl: string) {
  const acceptsHtml = request.headers.get("accept")?.includes("text/html") ?? true;
  if (!acceptsHtml) return NextResponse.json({ error: message }, { status: 403 });
  const html = `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Akses Ditolak | PRESTA SMK Tiara Nusa One</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f1f5fb;color:#0f2547;font-family:system-ui,-apple-system,sans-serif;padding:24px}
.card{max-width:460px;width:100%;background:#fff;border:1px solid #dbe4f0;border-radius:20px;padding:28px;box-shadow:0 24px 48px -30px rgba(15,37,71,.4)}
.badge{display:inline-block;padding:4px 10px;border-radius:999px;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;font-size:12px;font-weight:700}
h1{margin:14px 0 8px;font-size:22px}p{margin:0 0 20px;color:#475467;font-size:14px;line-height:1.6}
a{display:inline-flex;padding:10px 16px;border-radius:12px;text-decoration:none;font-size:13px;font-weight:600;margin-right:8px}
.p{background:#1d4ed8;color:#fff}.s{background:#f8fafc;color:#1d4ed8;border:1px solid #dbe4f0}
</style></head><body><main class="card"><span class="badge">403 · Akses ditolak</span><h1>Akun belum punya tugas di PRESTA</h1>
<p>${escapeHtml(message)}</p><a class="p" href="${escapeHtml(issuerUrl)}/modul">Kembali ke Humanis Insight</a><a class="s" href="/masuk">Halaman masuk</a></main></body></html>`;
  return new NextResponse(html, { status: 403, headers: { "content-type": "text/html; charset=utf-8" } });
}

function balikKeMasuk(origin: string, error: string) {
  const res = NextResponse.redirect(new URL(`/masuk?error=${encodeURIComponent(error)}`, origin));
  res.cookies.delete(OIDC_FLOW_COOKIE_NAME);
  return res;
}

type JwksDoc = { keys: Array<JsonWebKey & { kid?: string; alg?: string }> };
const JWKS_TTL_MS = 10 * 60 * 1000;
let jwksCache: { uri: string; data: JwksDoc; expiresAt: number } | null = null;

async function fetchJwks(uri: string, forceRefresh = false): Promise<JwksDoc> {
  if (!forceRefresh && jwksCache && jwksCache.uri === uri && jwksCache.expiresAt > Date.now()) {
    return jwksCache.data;
  }
  const res = await fetch(uri, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error("jwks");
  const data = (await res.json()) as JwksDoc;
  jwksCache = { uri, data, expiresAt: Date.now() + JWKS_TTL_MS };
  return data;
}

export async function GET(request: NextRequest) {
  const oidc = readOidcConfig();
  if (!oidc) return NextResponse.redirect(new URL("/masuk?error=oidc_belum_siap", request.nextUrl.origin));

  const oidcError = request.nextUrl.searchParams.get("error");
  if (oidcError) return balikKeMasuk(oidc.origin, oidcError.slice(0, 60));

  const code = request.nextUrl.searchParams.get("code")?.trim();
  const state = request.nextUrl.searchParams.get("state")?.trim();
  const flow = verifySignedPayload<OidcFlowCookie>((await cookies()).get(OIDC_FLOW_COOKIE_NAME)?.value);
  if (!code || !state || !flow || flow.expires <= Date.now() || flow.state !== state) {
    return balikKeMasuk(oidc.origin, "sesi_sso_tidak_valid");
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
        signal: AbortSignal.timeout(8000),
      }),
      fetchJwks(oidc.jwksUri),
    ]);
    if (!tokenRes.ok) return balikKeMasuk(oidc.origin, "penukaran_token_gagal");
    tokenBody = (await tokenRes.json()) as Record<string, unknown>;
    jwks = jwksDoc;
  } catch {
    return balikKeMasuk(oidc.origin, "idp_tidak_terjangkau");
  }

  const idToken = typeof tokenBody.id_token === "string" ? tokenBody.id_token : "";
  if (!idToken) return balikKeMasuk(oidc.origin, "id_token_kosong");

  let claims = verifyRs256TokenWithJwks(idToken, jwks, { issuer: oidc.issuer, audience: oidc.clientId, nonce: flow.nonce });
  if (!claims) {
    try {
      jwks = await fetchJwks(oidc.jwksUri, true);
      claims = verifyRs256TokenWithJwks(idToken, jwks, { issuer: oidc.issuer, audience: oidc.clientId, nonce: flow.nonce });
    } catch {
      claims = null;
    }
  }
  if (!claims || typeof claims.sub !== "string") return balikKeMasuk(oidc.origin, "verifikasi_token_gagal");

  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const username = (str(claims.preferred_username) ?? str(claims.nip) ?? str(claims.studentId) ?? claims.sub).toLowerCase();
  const sesi: Omit<PrestaSession, "exp"> = {
    sub: claims.sub,
    username,
    name: str(claims.name) ?? username,
    roles: normalisasiPeran(claims.roles),
    nis: str(claims.studentId),
    auth: "sso",
  };

  const store = await ambilStore();
  const aktor = await aktorDariSesi(store, { ...sesi, exp: 0 });
  if (!bolehMasuk(aktor)) {
    const res = halamanDitolak(
      request,
      sesi.roles.includes("SISWA")
        ? "Akun siswa Anda belum terhubung dengan data kehadiran di PRESTA. Pastikan NIS di akun Humanis sama dengan NIS di sekolah, lalu minta wali kelas atau Admin memeriksanya."
        : "Akun Humanis Anda sudah benar, tetapi belum diberi tugas di PRESTA (guru, guru piket, wali kelas, atau sekretaris kelas). Minta Admin Presta menambahkan Anda di menu Pengaturan.",
      oidc.issuer,
    );
    res.cookies.delete(OIDC_FLOW_COOKIE_NAME);
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }

  const awal = punyaIzin(aktor, "lihat.ringkasan") ? "/dasbor" : "/saya";
  const tujuan = safeReturnPath(flow.returnTo === "/" ? awal : flow.returnTo);
  // Siswa yang membuka tautan halaman staf diarahkan ke halaman miliknya, bukan ke halaman yang akan menolaknya.
  const response = NextResponse.redirect(new URL(!punyaIzin(aktor, "lihat.ringkasan") && !tujuan.startsWith("/saya") ? "/saya" : tujuan, oidc.origin));
  response.cookies.delete(OIDC_FLOW_COOKIE_NAME);
  response.cookies.set(SESSION_COOKIE_NAME, createSessionCookieValue(sesi), {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(oidc.origin),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}
