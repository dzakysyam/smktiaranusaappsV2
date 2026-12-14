import { NextRequest, NextResponse } from "next/server";
import * as oidc from "openid-client";
import { oidcConfig, oidcRedirect, safeReturn, seal, appOrigin, shouldUseSecureCookie } from "@/lib/auth";

export async function GET(req: NextRequest) {
  if (!process.env.OIDC_ISSUER || !process.env.OIDC_CLIENT_ID || !process.env.SESSION_KEY) {
    return new NextResponse("Penyedia identitas sekolah belum dikonfigurasi", { status: 503 });
  }
  try {
    const cfg = await oidcConfig();
    const verifier = oidc.randomPKCECodeVerifier();
    const challenge = await oidc.calculatePKCECodeChallenge(verifier);
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    const target = safeReturn(req.nextUrl.searchParams.get("returnTo"));

    const url = oidc.buildAuthorizationUrl(cfg, {
      redirect_uri: oidcRedirect(),
      scope: "openid profile",
      code_challenge: challenge,
      code_challenge_method: "S256",
      state,
      nonce,
    });

    const response = NextResponse.redirect(url);
    response.cookies.set(
      "tu_flow",
      seal({ verifier, state, nonce, target, expires: Date.now() + 300_000 }),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: shouldUseSecureCookie(appOrigin()),
        maxAge: 300,
        path: "/api/auth",
      },
    );
    return response;
  } catch {
    return new NextResponse("Penyedia identitas sekolah tidak tersedia", { status: 503 });
  }
}
