import { NextRequest, NextResponse } from "next/server";
import * as oidc from "openid-client";
import { oidcConfig, roleFromClaims, safeReturn, seal, unseal, appOrigin, shouldUseSecureCookie } from "@/lib/auth";
import { hasActiveVerifierAssignment } from "@/lib/assignments";

type Flow = {
  verifier: string;
  state: string;
  nonce: string;
  target: string;
  expires: number;
};

function wantsHtml(req: NextRequest): boolean {
  return (req.headers.get("accept") ?? "").includes("text/html");
}

function forbiddenHtmlPage(): string {
  const humanisUrl = (process.env.OIDC_ISSUER || "https://humanis-insight-smktn.vercel.app").replace(/\/+$/, "");
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Akses Ditolak | SENTRA Tata Usaha</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f6f8fb;color:#1b2b40;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
    main{max-width:460px;width:100%;background:#fff;border:1px solid #e3e8ef;border-radius:16px;padding:28px;box-shadow:0 12px 30px rgba(16,43,71,.06)}
    img{height:44px;width:auto;margin-bottom:16px}
    .tag{display:inline-block;padding:4px 10px;border-radius:999px;background:#fef2f2;color:#b42318;font-size:12px;font-weight:600;margin-bottom:10px}
    h1{margin:0 0 8px;font-size:21px;color:#102b47}
    p{margin:0 0 20px;font-size:14px;line-height:1.6;color:#667085}
    .actions{display:flex;flex-wrap:wrap;gap:10px}
    a{display:inline-flex;align-items:center;justify-content:center;padding:10px 16px;border-radius:10px;font-size:14px;font-weight:600;text-decoration:none}
    .primary{background:#173b63;color:#fff}
    .secondary{border:1px solid #d0d5dd;color:#1b2b40;background:#fff}
  </style>
</head>
<body>
  <main>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px">
      <img src="/branding/sentra-logo.webp" alt="SENTRA Tata Usaha" style="margin:0" />
      <img src="/models/sentra-robot-poster.svg" alt="" width="64" height="70" aria-hidden="true" style="height:70px;width:auto;margin:0" />
    </div>
    <div><span class="tag">HTTP 403 · Akses Ditolak</span></div>
    <h1>Akses ke SENTRA tidak diizinkan</h1>
    <p>Identitas akun sekolah Anda berhasil dikenali, tetapi peran akun saat ini belum memiliki izin untuk membuka ruang kerja Tata Usaha. Silakan kembali ke Humanis Insight atau hubungi Admin Sekolah.</p>
    <div class="actions">
      <a class="primary" href="${humanisUrl}/dashboard">Kembali ke Humanis Insight</a>
      <a class="secondary" href="/masuk">Halaman Masuk SENTRA</a>
    </div>
  </main>
</body>
</html>`;
}

export async function GET(req: NextRequest) {
  const flow = unseal<Flow>(req.cookies.get("tu_flow")?.value ?? "");

  if (!flow || flow.expires < Date.now() || !flow.nonce) {
    if (wantsHtml(req)) {
      return NextResponse.redirect(new URL("/masuk?error=expired", req.url));
    }
    return new NextResponse("Alur login kedaluwarsa", { status: 401 });
  }

  try {
    const cfg = await oidcConfig();
    const tokens = await oidc.authorizationCodeGrant(cfg, new URL(req.url), {
      pkceCodeVerifier: flow.verifier,
      expectedState: flow.state,
      expectedNonce: flow.nonce,
    });

    const claims = tokens.claims();
    if (!claims?.sub) throw new Error("Subjek OIDC kosong");

    // Pakai klaim id_token yang sudah terverifikasi RS256 langsung agar tidak menambah roundtrip HTTP userinfo.
    let userClaims: Record<string, unknown> = claims as unknown as Record<string, unknown>;
    if (!Array.isArray(userClaims.roles)) {
      const user = await oidc.fetchUserInfo(cfg, tokens.access_token, claims.sub);
      userClaims = user as Record<string, unknown>;
    }
    const role = roleFromClaims(userClaims, await hasActiveVerifierAssignment(userClaims.nip));

    if (!role) {
      if (wantsHtml(req)) {
        return new NextResponse(forbiddenHtmlPage(), {
          status: 403,
          headers: { "content-type": "text/html; charset=utf-8" },
        });
      }
      return new NextResponse("Akses TU tidak diizinkan", { status: 403 });
    }

    const displayName =
      typeof userClaims.name === "string" && userClaims.name.trim()
        ? userClaims.name.trim()
        : typeof claims.name === "string" && claims.name.trim()
          ? claims.name.trim()
          : undefined;

    const res = NextResponse.redirect(new URL(safeReturn(flow.target), req.url));

    res.cookies.set(
      "tu_session",
      seal({
        actor: { subject: claims.sub, role, ...(displayName ? { displayName } : {}) },
        expires: Date.now() + 3_600_000,
        auth: "sso",
      }),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: shouldUseSecureCookie(appOrigin()),
        maxAge: 3600,
        path: "/",
      },
    );

    res.cookies.delete("tu_flow");
    return res;
  } catch {
    if (wantsHtml(req)) {
      return NextResponse.redirect(new URL("/masuk?error=failed", req.url));
    }
    return new NextResponse("Autentikasi gagal", { status: 401 });
  }
}
