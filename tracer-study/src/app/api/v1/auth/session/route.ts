import { NextResponse } from 'next/server';
import {
  TRACER_SESSION_COOKIE,
  assertSameOrigin,
  readSessionCookieFromRequest,
  verifySessionToken,
} from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const actor = verifySessionToken(readSessionCookieFromRequest(request));
  return NextResponse.json({ data: { authenticated: Boolean(actor), actor } });
}

/**
 * Masuk langsung di website Tracer Study (termasuk akses cepat Mode Demo per peran) dinonaktifkan.
 * Semua akun masuk lewat SSO Humanis (/api/v1/auth/login) supaya sesi selalu bertanda SSO.
 */
export async function POST() {
  return NextResponse.json(
    {
      error: {
        code: 'DIRECT_LOGIN_DISABLED',
        message: 'Masuk langsung di website ini sudah dinonaktifkan. Gunakan Masuk lewat Humanis Insight',
      },
      login: '/api/v1/auth/login',
    },
    { status: 410, headers: { 'cache-control': 'no-store' } },
  );
}

export async function DELETE(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { error: { code: 'CSRF_ORIGIN_MISMATCH', message: 'Asal permintaan tidak cocok.' } },
      { status: 403 },
    );
  }
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(TRACER_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
