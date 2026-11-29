import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { issueSessionToken, TRACER_SESSION_COOKIE } from '@/lib/auth';
import { TRACER_ROLES, type TracerRole } from '@/lib/tracer-domain';
import { getTracerStore } from '@/lib/tracer-store';

export const dynamic = 'force-dynamic';

const LOCAL_DEV_SSO_SECRET = 'dev-local-tracer-sso-handoff-secret-2026';

type HandoffPayload = {
  readonly sub: string;
  readonly name: string;
  readonly role: TracerRole;
  readonly studentId: string | null;
  readonly exp: number;
};

function getSharedSsoSecret(): string {
  const fromEnv = process.env.TRACER_SSO_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 32) {
    return fromEnv;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('TRACER_SSO_SECRET wajib diisi minimal 32 karakter pada produksi.');
  }
  return LOCAL_DEV_SSO_SECRET;
}

function verifyHandoffToken(token: string | null): HandoffPayload | null {
  if (!token) return null;
  const idx = token.lastIndexOf('.');
  if (idx <= 0) return null;
  const body = token.slice(0, idx);
  const sig = token.slice(idx + 1);

  const expected = Buffer.from(
    createHmac('sha256', getSharedSsoSecret()).update(body).digest('base64url'),
  );
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as HandoffPayload;
    if (
      typeof parsed.sub !== 'string' ||
      typeof parsed.name !== 'string' ||
      !(TRACER_ROLES as readonly string[]).includes(parsed.role) ||
      typeof parsed.exp !== 'number' ||
      parsed.exp * 1000 <= Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * GET /api/v1/auth/sso-callback?token=...
 *
 * Menerima handoff SSO bertanda tangan HMAC-SHA256 dari Humanis Insight,
 * menerbitkan cookie sesi HttpOnly Tracer Study, dan mengarahkan ke beranda.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const verified = verifyHandoffToken(url.searchParams.get('token'));

  if (!verified) {
    return NextResponse.redirect(new URL('/masuk?error=sso_invalid', origin));
  }

  let alumniId: string | null = null;
  if (verified.role === 'SISWA') {
    const store = getTracerStore();
    const all = store.listAll();
    alumniId = all[0]?.alumniId ?? null;
  }

  const sessionToken = issueSessionToken({
    id: verified.sub,
    displayName: verified.name,
    role: verified.role,
    alumniId,
  });

  const response = NextResponse.redirect(new URL('/', origin));
  response.cookies.set(TRACER_SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 28_800,
  });

  return response;
}
