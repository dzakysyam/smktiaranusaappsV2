import { timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { issueSessionToken, TRACER_SESSION_COOKIE } from '@/lib/auth';
import type { TracerRole } from '@/lib/tracer-domain';
import { getTracerStore } from '@/lib/tracer-store';
import { TRACER_OIDC_TX_COOKIE } from '../login/route';

export const dynamic = 'force-dynamic';

type OidcTx = {
  readonly state: string;
  readonly codeVerifier: string;
  readonly redirectUri: string;
  readonly issuedAt: number;
};

function mapHumanisRoles(roles: readonly string[]): TracerRole | null {
  if (roles.includes('KEPALA_SEKOLAH') || roles.includes('principal')) return 'KEPALA_SEKOLAH';
  if (roles.includes('BK') || roles.includes('ADMIN')) return 'BK';
  if (roles.includes('SISWA')) return 'SISWA';
  return null;
}

function redirectWithClear(targetUrl: URL): NextResponse {
  const res = NextResponse.redirect(targetUrl);
  res.cookies.set(TRACER_OIDC_TX_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}

/**
 * GET /api/v1/auth/callback?code=...&state=...
 *
 * Menerima OIDC Authorization Code dari Humanis Insight, memverifikasi state & PKCE,
 * mengambil klaim terverifikasi dari /api/oidc/userinfo, lalu menerbitkan sesi lokal.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get('code')?.trim() ?? '';
  const state = url.searchParams.get('state')?.trim() ?? '';

  const cookieStore = await cookies();
  const rawTx = cookieStore.get(TRACER_OIDC_TX_COOKIE)?.value;

  if (!code || !state || !rawTx) {
    return redirectWithClear(new URL('/masuk?error=sso_invalid', origin));
  }

  let tx: OidcTx;
  try {
    tx = JSON.parse(Buffer.from(rawTx, 'base64url').toString('utf8')) as OidcTx;
  } catch {
    return redirectWithClear(new URL('/masuk?error=sso_invalid', origin));
  }

  const expectedState = Buffer.from(tx.state ?? '');
  const actualState = Buffer.from(state);
  if (
    expectedState.length !== actualState.length ||
    !timingSafeEqual(expectedState, actualState) ||
    Date.now() - tx.issuedAt > 300_000
  ) {
    return redirectWithClear(new URL('/masuk?error=sso_invalid', origin));
  }

  const issuer = (process.env.HUMANIS_API_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
  const clientId = process.env.OIDC_CLIENT_ID?.trim() || 'tracer-study';

  // 1. Tukar authorization code + PKCE verifier ke token
  const tokenParams = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: tx.redirectUri,
    client_id: clientId,
    code_verifier: tx.codeVerifier,
  });

  const tokenRes = await fetch(`${issuer}/api/oidc/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: tokenParams.toString(),
    cache: 'no-store',
  }).catch(() => null);

  if (!tokenRes || !tokenRes.ok) {
    return redirectWithClear(new URL('/masuk?error=sso_invalid', origin));
  }

  const tokenBody = (await tokenRes.json().catch(() => null)) as {
    access_token?: string;
  } | null;

  if (!tokenBody?.access_token) {
    return redirectWithClear(new URL('/masuk?error=sso_invalid', origin));
  }

  // 2. Ambil klaim terverifikasi dari /api/oidc/userinfo
  const userinfoRes = await fetch(`${issuer}/api/oidc/userinfo`, {
    headers: {
      authorization: `Bearer ${tokenBody.access_token}`,
      accept: 'application/json',
    },
    cache: 'no-store',
  }).catch(() => null);

  if (!userinfoRes || !userinfoRes.ok) {
    return redirectWithClear(new URL('/masuk?error=sso_invalid', origin));
  }

  const userinfo = (await userinfoRes.json().catch(() => null)) as {
    sub?: string;
    name?: string;
    roles?: string[];
  } | null;

  if (!userinfo?.sub || !userinfo.name || !Array.isArray(userinfo.roles)) {
    return redirectWithClear(new URL('/masuk?error=sso_invalid', origin));
  }

  const mappedRole = mapHumanisRoles(userinfo.roles);
  if (!mappedRole) {
    return redirectWithClear(new URL('/masuk?error=sso_forbidden', origin));
  }

  let alumniId: string | null = null;
  if (mappedRole === 'SISWA') {
    const store = getTracerStore();
    alumniId = store.listAll()[0]?.alumniId ?? null;
  }

  const sessionToken = issueSessionToken({
    id: userinfo.sub,
    displayName: userinfo.name,
    role: mappedRole,
    alumniId,
  });

  const response = redirectWithClear(new URL('/', origin));
  response.cookies.set(TRACER_SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 28_800,
  });

  return response;
}
