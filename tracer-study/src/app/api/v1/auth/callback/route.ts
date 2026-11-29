import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { TRACER_SESSION_COOKIE, issueSessionToken } from '@/lib/auth';
import {
  mapOidcRolesToTracerRole,
  safeReturnPath,
  verifyRs256TokenWithJwks,
  type OidcFlowCookie,
} from '@/lib/oidc';

export const dynamic = 'force-dynamic';

function unsealFlow(raw: string | undefined): OidcFlowCookie | null {
  if (!raw) return null;
  const idx = raw.lastIndexOf('.');
  if (idx <= 0) return null;
  const body = raw.slice(0, idx);
  const sig = raw.slice(idx + 1);
  const secret = process.env.SESSION_SECRET?.trim() || 'dev-tracer-flow-secret-not-for-production';
  const expected = Buffer.from(createHmac('sha256', secret).update(body).digest('base64url'));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as OidcFlowCookie;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const issuer = process.env.OIDC_ISSUER?.trim().replace(/\/$/, '');
  const clientId = process.env.OIDC_CLIENT_ID?.trim() || 'tracer-study';
  const appOrigin = process.env.APP_ORIGIN?.trim() || 'http://localhost:3200';
  if (!issuer) return new NextResponse('OIDC belum dikonfigurasi', { status: 503 });

  const flow = unsealFlow(request.cookies.get('tracer_oidc_flow')?.value);
  if (!flow || flow.expires <= Date.now()) {
    return new NextResponse('Alur login kedaluwarsa', { status: 401 });
  }

  const code = request.nextUrl.searchParams.get('code');
  const state = request.nextUrl.searchParams.get('state');
  if (!code || state !== flow.state) {
    return new NextResponse('State OIDC tidak cocok', { status: 401 });
  }

  try {
    const tokenRes = await fetch(`${issuer}/api/oidc/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${appOrigin}/api/v1/auth/callback`,
        client_id: clientId,
        code_verifier: flow.verifier,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!tokenRes.ok) return new NextResponse('Penukaran token gagal', { status: 401 });
    const tokens = (await tokenRes.json()) as { access_token: string; id_token: string };

    const jwksRes = await fetch(`${issuer}/api/oidc/jwks`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!jwksRes.ok) return new NextResponse('JWKS tidak tersedia', { status: 503 });
    const jwks = (await jwksRes.json()) as { keys: Array<Record<string, unknown>> };

    const idClaims = verifyRs256TokenWithJwks(tokens.id_token, jwks, {
      issuer,
      audience: clientId,
      nonce: flow.nonce,
    });
    if (!idClaims || typeof idClaims.sub !== 'string') {
      return new NextResponse('Verifikasi ID token gagal', { status: 401 });
    }

    const userinfoRes = await fetch(`${issuer}/api/oidc/userinfo`, {
      headers: { authorization: `Bearer ${tokens.access_token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!userinfoRes.ok) return new NextResponse('Userinfo gagal', { status: 401 });
    const userinfo = (await userinfoRes.json()) as {
      sub: string;
      name?: string;
      roles?: string[];
      studentId?: string | null;
    };

    const role = mapOidcRolesToTracerRole(userinfo.roles);
    if (!role) {
      return new NextResponse('Role tidak diizinkan mengakses Tracer Study', { status: 403 });
    }

    const sessionToken = issueSessionToken({
      id: userinfo.sub,
      displayName: userinfo.name || userinfo.sub,
      role,
      alumniId: role === 'SISWA' ? (userinfo.studentId ?? 'ALU-2025-0002') : null,
    });

    const res = NextResponse.redirect(new URL(safeReturnPath(flow.returnTo), appOrigin));
    res.cookies.set(TRACER_SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 28_800,
    });
    res.cookies.delete('tracer_oidc_flow');
    return res;
  } catch {
    return new NextResponse('Autentikasi OIDC gagal', { status: 401 });
  }
}
