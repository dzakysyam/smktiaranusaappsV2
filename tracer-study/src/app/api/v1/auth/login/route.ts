import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export const TRACER_OIDC_TX_COOKIE = 'tracer_oidc_tx';

/**
 * GET /api/v1/auth/login
 *
 * Memulai OIDC Authorization Code Flow + PKCE (S256) menuju Humanis Insight IdP.
 */
export async function GET(request: Request) {
  const issuer = (process.env.HUMANIS_API_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
  const clientId = process.env.OIDC_CLIENT_ID?.trim() || 'tracer-study';
  const appOrigin = (process.env.APP_ORIGIN?.trim() || new URL(request.url).origin).replace(/\/+$/, '');
  const redirectUri = `${appOrigin}/api/v1/auth/callback`;

  const state = randomBytes(24).toString('base64url');
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');

  const txPayload = Buffer.from(
    JSON.stringify({
      state,
      codeVerifier,
      redirectUri,
      issuedAt: Date.now(),
    }),
    'utf8',
  ).toString('base64url');

  const authorizeUrl = new URL(`${issuer}/api/oidc/authorize`);
  authorizeUrl.searchParams.set('response_type', 'code');
  authorizeUrl.searchParams.set('client_id', clientId);
  authorizeUrl.searchParams.set('redirect_uri', redirectUri);
  authorizeUrl.searchParams.set('scope', 'openid profile');
  authorizeUrl.searchParams.set('state', state);
  authorizeUrl.searchParams.set('code_challenge', codeChallenge);
  authorizeUrl.searchParams.set('code_challenge_method', 'S256');

  const response = NextResponse.redirect(authorizeUrl.toString());
  response.cookies.set(TRACER_OIDC_TX_COOKIE, txPayload, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 300,
  });

  return response;
}
