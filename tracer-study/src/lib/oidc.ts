import {
  createHash,
  createPrivateKey,
  createPublicKey,
  createSign,
  createVerify,
  randomBytes,
  randomUUID,
  type JsonWebKey,
} from 'node:crypto';
import type { TracerRole } from './tracer-domain';

export type OidcFlowCookie = {
  readonly verifier: string;
  readonly state: string;
  readonly nonce: string;
  readonly returnTo: string;
  readonly expires: number;
};

export function safeReturnPath(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')
    ? value
    : '/';
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

export function mapOidcRolesToTracerRole(roles: unknown): TracerRole | null {
  if (!Array.isArray(roles)) return null;
  const set = new Set(roles.filter((r): r is string => typeof r === 'string').map((r) => r.trim().toUpperCase()));
  if (set.has('ADMIN_IT')) return 'ADMIN_IT';
  if (set.has('KEPALA_SEKOLAH')) return 'KEPALA_SEKOLAH';
  if (set.has('TATA_USAHA')) return 'TATA_USAHA';
  if (set.has('BK')) return 'BK';
  if (set.has('SISWA')) return 'SISWA';
  return null;
}

export function verifyRs256TokenWithJwks(
  token: string,
  jwks: { keys: Array<JsonWebKey & { kid?: string; alg?: string }> },
  expected: { issuer: string; audience: string; nonce?: string },
): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;
  if (!h || !p || !s) return null;
  try {
    const header = JSON.parse(Buffer.from(h, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256') return null;
    const jwk = jwks.keys.find((k) => !header.kid || k.kid === header.kid) ?? jwks.keys[0];
    if (!jwk) return null;

    const pub = createPublicKey({ key: jwk, format: 'jwk' });
    const verifier = createVerify('RSA-SHA256');
    verifier.update(`${h}.${p}`);
    verifier.end();
    if (!verifier.verify(pub, Buffer.from(s, 'base64url'))) return null;

    const payload = JSON.parse(Buffer.from(p, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= now) return null;
    if (payload.iss !== expected.issuer.replace(/\/$/, '')) return null;
    const aud = payload.aud;
    const audOk = Array.isArray(aud) ? aud.includes(expected.audience) : aud === expected.audience;
    if (!audOk) return null;
    if (expected.nonce && payload.nonce !== expected.nonce) return null;
    return payload;
  } catch {
    return null;
  }
}

export function signTracerServiceJwt(options: {
  privateKeyPem: string;
  issuer: string;
  audience: string;
  scope: string;
  ttlSeconds?: number;
}): string {
  const key = createPrivateKey(options.privateKeyPem.replace(/\\n/g, '\n'));
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'service+jwt' })).toString(
    'base64url',
  );
  const body = Buffer.from(
    JSON.stringify({
      iss: options.issuer.replace(/\/$/, ''),
      sub: 'tracer-study',
      aud: options.audience,
      scope: options.scope,
      jti: randomUUID(),
      iat: now,
      exp: now + (options.ttlSeconds ?? 120),
    }),
  ).toString('base64url');
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${body}`);
  signer.end();
  return `${header}.${body}.${signer.sign(key).toString('base64url')}`;
}

/**
 * Flag `secure` cookie sesi/alur OIDC.
 * Selalu aktif bila origin HTTPS. Di production hanya boleh nonaktif untuk origin
 * loopback HTTP (menjalankan `next start` di mesin lokal); origin lain fail-closed.
 */
export function shouldUseSecureCookie(origin: string): boolean {
  if (origin.startsWith('https://')) return true;
  if (process.env.NODE_ENV !== 'production') return false;
  return !isLoopbackHttpOrigin(origin);
}

export function isLoopbackHttpOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
  } catch {
    return false;
  }
}
