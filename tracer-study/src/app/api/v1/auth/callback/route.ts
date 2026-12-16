import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { TRACER_SESSION_COOKIE, issueSessionToken } from '@/lib/auth';

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Halaman penolakan yang menjelaskan alasannya dan memberi jalan kembali ke Humanis (bukan teks polos). */
function ditolak(judul: string, pesan: string, issuer: string): NextResponse {
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Akses ditolak · Tracer Study</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f8f3e8;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#2b3446}
main{max-width:460px;margin:24px;padding:28px;border-radius:20px;background:#fffdf8;border:1px solid #e5dfd4;text-align:left}
.b{display:inline-block;padding:4px 10px;border-radius:999px;background:#fdecec;color:#991b1b;font-size:12px;font-weight:700}
h1{font-size:21px;margin:14px 0 8px;color:#123568}p{line-height:1.55;margin:0 0 18px}
a{display:inline-block;padding:10px 16px;border-radius:12px;background:#123568;color:#fff;text-decoration:none;font-weight:600}</style></head>
<body><main><span class="b">403 · Akses ditolak</span><h1>${esc(judul)}</h1><p>${esc(pesan)}</p><a href="${esc(issuer)}/modul">Kembali ke Humanis Insight</a></main></body></html>`;
  return new NextResponse(html, { status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
import {
  mapOidcRolesToTracerRole,
  safeReturnPath,
  verifyRs256TokenWithJwks,
  type OidcFlowCookie,
  shouldUseSecureCookie,
} from '@/lib/oidc';

export const dynamic = 'force-dynamic';

type JwksDoc = { keys: Array<Record<string, unknown>> };
const JWKS_TTL_MS = 10 * 60 * 1000;
let jwksCache: { issuer: string; data: JwksDoc; expiresAt: number } | null = null;

async function getJwks(issuer: string, forceRefresh = false): Promise<JwksDoc | null> {
  if (!forceRefresh && jwksCache && jwksCache.issuer === issuer && jwksCache.expiresAt > Date.now()) {
    return jwksCache.data;
  }
  const res = await fetch(`${issuer}/api/oidc/jwks`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as JwksDoc;
  jwksCache = { issuer, data, expiresAt: Date.now() + JWKS_TTL_MS };
  return data;
}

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
    const [tokenRes, cachedJwks] = await Promise.all([
      fetch(`${issuer}/api/oidc/token`, {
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
      }),
      getJwks(issuer),
    ]);
    if (!tokenRes.ok) return new NextResponse('Penukaran token gagal', { status: 401 });
    const tokens = (await tokenRes.json()) as { access_token: string; id_token: string };

    let jwks = cachedJwks;
    if (!jwks) return new NextResponse('JWKS tidak tersedia', { status: 503 });

    let idClaims = verifyRs256TokenWithJwks(tokens.id_token, jwks, {
      issuer,
      audience: clientId,
      nonce: flow.nonce,
    });
    if (!idClaims) {
      jwks = await getJwks(issuer, true);
      if (jwks) {
        idClaims = verifyRs256TokenWithJwks(tokens.id_token, jwks, {
          issuer,
          audience: clientId,
          nonce: flow.nonce,
        });
      }
    }
    if (!idClaims || typeof idClaims.sub !== 'string') {
      return new NextResponse('Verifikasi ID token gagal', { status: 401 });
    }

    let userinfo: {
      sub: string;
      name?: string;
      roles?: string[];
      studentId?: string | null;
    };
    if (Array.isArray(idClaims.roles)) {
      userinfo = {
        sub: idClaims.sub,
        name: typeof idClaims.name === 'string' ? idClaims.name : undefined,
        roles: idClaims.roles as string[],
        studentId: typeof idClaims.studentId === 'string' ? idClaims.studentId : null,
      };
    } else {
      const userinfoRes = await fetch(`${issuer}/api/oidc/userinfo`, {
        headers: { authorization: `Bearer ${tokens.access_token}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      if (!userinfoRes.ok) return new NextResponse('Userinfo gagal', { status: 401 });
      userinfo = (await userinfoRes.json()) as typeof userinfo;
    }

    const role = mapOidcRolesToTracerRole(userinfo.roles);
    if (!role) {
      return ditolak('Peran akun belum diizinkan', 'Akun Humanis Anda dikenali, tetapi perannya belum termasuk pengguna Tracer Study. Minta Admin Sekolah memeriksa peran akun Anda.', issuer);
    }

    // Akun alumni wajib terhubung ke data lulusan resmi; tidak ada ID cadangan.
    if (role === 'SISWA' && !userinfo.studentId) {
      return ditolak('Akun belum terhubung data lulusan', 'Akun alumni belum terhubung dengan data lulusan Tracer Study. Hubungi Admin Sekolah untuk mengaitkan akun Anda.', issuer);
    }

    const sessionToken = issueSessionToken({
      id: userinfo.sub,
      displayName: userinfo.name || userinfo.sub,
      role,
      alumniId: role === 'SISWA' ? (userinfo.studentId ?? null) : null,
    }, 28_800, { sso: true });

    const res = NextResponse.redirect(new URL(safeReturnPath(flow.returnTo), appOrigin));
    res.cookies.set(TRACER_SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: shouldUseSecureCookie(appOrigin),
      path: '/',
      maxAge: 28_800,
    });
    res.cookies.delete('tracer_oidc_flow');
    return res;
  } catch {
    return new NextResponse('Autentikasi OIDC gagal', { status: 401 });
  }
}
