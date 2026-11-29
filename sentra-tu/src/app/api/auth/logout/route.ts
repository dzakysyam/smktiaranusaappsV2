import { NextRequest, NextResponse } from "next/server";
import { csrf, respond } from "@/lib/request";

export async function POST(req: NextRequest) {
  try {
    csrf(req);
    const appOrigin = process.env.APP_ORIGIN || "http://localhost:3100";
    const issuer = process.env.OIDC_ISSUER?.replace(/\/$/, "");
    const redirectTarget = issuer
      ? new URL(
          `${issuer}/api/oidc/logout?post_logout_redirect_uri=${encodeURIComponent(`${appOrigin}/`)}`,
        )
      : new URL("/", appOrigin);

    const res = NextResponse.redirect(redirectTarget, 303);
    res.cookies.delete("tu_session");
    return res;
  } catch (error) {
    return respond(error);
  }
}
