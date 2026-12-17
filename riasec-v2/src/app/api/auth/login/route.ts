import { NextRequest, NextResponse } from "next/server";
import {
  createPkcePair,
  createRandomStateOrNonce,
  readOidcConfig,
  safeReturnPath,
  shouldUseSecureCookie,
  type OidcFlowCookie,
} from "@/lib/oidc";
import { OIDC_FLOW_COOKIE_NAME, signPayload } from "@/lib/session";

export async function GET(request: NextRequest) {
  const oidc = readOidcConfig();
  if (!oidc) {
    return NextResponse.json(
      { error: "OIDC Humanis Insight belum dikonfigurasi pada server RIASEC." },
      { status: 503 },
    );
  }

  const returnTo = safeReturnPath(request.nextUrl.searchParams.get("returnTo"), "/");
  const { verifier, challenge } = createPkcePair();
  const state = createRandomStateOrNonce();
  const nonce = createRandomStateOrNonce();

  const authorizeUrl = new URL(`${oidc.issuer}/api/oidc/authorize`);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", oidc.clientId);
  authorizeUrl.searchParams.set("redirect_uri", `${oidc.origin}/api/auth/callback`);
  authorizeUrl.searchParams.set("scope", "openid profile");
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("nonce", nonce);
  authorizeUrl.searchParams.set("code_challenge", challenge);
  authorizeUrl.searchParams.set("code_challenge_method", "S256");

  const flowCookie = signPayload<OidcFlowCookie>({
    verifier,
    state,
    nonce,
    returnTo,
    expires: Date.now() + 5 * 60 * 1000,
  });

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(OIDC_FLOW_COOKIE_NAME, flowCookie, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(oidc.origin),
    path: "/",
    maxAge: 300,
  });
  return response;
}
