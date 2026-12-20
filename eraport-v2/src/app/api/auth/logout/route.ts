import { NextRequest, NextResponse } from "next/server";
import { readOidcConfig } from "@/lib/oidc";
import { isSameOriginRequest, OIDC_FLOW_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/session";

/** Keluar dari eRapor lalu akhiri sesi IdP Humanis (end_session). Hanya POST dari asal yang sama. */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Permintaan keluar ditolak karena asal tidak cocok." }, { status: 403 });
  }
  const oidc = readOidcConfig();
  const origin = oidc?.origin || request.nextUrl.origin;
  let target = new URL("/?keluar=1", origin);
  if (oidc) {
    target = new URL(`${oidc.issuer}/api/oidc/logout`);
    target.searchParams.set("post_logout_redirect_uri", `${origin}/`);
  }
  const response = NextResponse.redirect(target, 303);
  response.cookies.set(SESSION_COOKIE_NAME, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax" });
  response.cookies.set(OIDC_FLOW_COOKIE_NAME, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax" });
  return response;
}
