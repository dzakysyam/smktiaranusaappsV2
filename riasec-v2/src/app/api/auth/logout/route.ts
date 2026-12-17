import { NextRequest, NextResponse } from "next/server";
import { readOidcConfig } from "@/lib/oidc";
import { isSameOriginRequest, OIDC_FLOW_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/session";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Permintaan keluar ditolak karena asal tidak cocok." },
      { status: 403 },
    );
  }

  const oidc = readOidcConfig();
  const origin = oidc?.origin || request.nextUrl.origin;

  let target = new URL("/?logout=1", origin);
  if (oidc) {
    const endSession = new URL(`${oidc.issuer}/api/oidc/logout`);
    endSession.searchParams.set("post_logout_redirect_uri", `${origin}/`);
    target = endSession;
  }

  const response = NextResponse.redirect(target, 303);
  response.cookies.delete(SESSION_COOKIE_NAME);
  response.cookies.delete(OIDC_FLOW_COOKIE_NAME);
  return response;
}
