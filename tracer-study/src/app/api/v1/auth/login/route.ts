import { createHmac, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createPkcePair, safeReturnPath, type OidcFlowCookie, shouldUseSecureCookie } from '@/lib/oidc';

export const dynamic = 'force-dynamic';

function sealFlow(flow: OidcFlowCookie): string {
  const secret = process.env.SESSION_SECRET?.trim() || 'dev-tracer-flow-secret-not-for-production';
  const body = Buffer.from(JSON.stringify(flow), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export async function GET(request: Request) {
  const issuer = process.env.OIDC_ISSUER?.trim().replace(/\/$/, '');
  const clientId = process.env.OIDC_CLIENT_ID?.trim() || 'tracer-study';
  const appOrigin = process.env.APP_ORIGIN?.trim() || 'http://localhost:3200';
  if (!issuer) {
    return new NextResponse('Penyedia identitas OIDC belum dikonfigurasi', { status: 503 });
  }

  const url = new URL(request.url);
  const returnTo = safeReturnPath(url.searchParams.get('returnTo'));
  const { verifier, challenge } = createPkcePair();
  const state = randomBytes(16).toString('base64url');
  const nonce = randomBytes(16).toString('base64url');

  const authorizeUrl = new URL(`${issuer}/api/oidc/authorize`);
  authorizeUrl.searchParams.set('client_id', clientId);
  authorizeUrl.searchParams.set('redirect_uri', `${appOrigin}/api/v1/auth/callback`);
  authorizeUrl.searchParams.set('response_type', 'code');
  authorizeUrl.searchParams.set('scope', 'openid profile');
  authorizeUrl.searchParams.set('state', state);
  authorizeUrl.searchParams.set('nonce', nonce);
  authorizeUrl.searchParams.set('code_challenge', challenge);
  authorizeUrl.searchParams.set('code_challenge_method', 'S256');

  const res = NextResponse.redirect(authorizeUrl);
  res.cookies.set(
    'tracer_oidc_flow',
    sealFlow({ verifier, state, nonce, returnTo, expires: Date.now() + 300_000 }),
    {
      httpOnly: true,
      sameSite: 'lax',
      secure: shouldUseSecureCookie(appOrigin),
      maxAge: 300,
      path: '/api/v1/auth',
    },
  );
  return res;
}
