import { NextResponse, type NextRequest } from "next/server";

// File debug lokal tidak boleh diakses lewat HTTP.
export const config = { matcher: ["/api/__probe/:path*"] };

export function proxy(request: NextRequest) {
  void request;
  return new NextResponse(null, { status: 404 });
}
