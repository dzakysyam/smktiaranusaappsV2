import { createPrivateKey, randomUUID } from "node:crypto";
import { SignJWT } from "jose";

/**
 * Penandatangan RS256 `service+jwt` independen untuk integrasi latar belakang.
 * Tidak bergantung pada OAuth2 `client_credentials` (yang tidak tersedia di Supabase OAuth Server)
 * dan tidak pernah memakai token pengguna admin.
 */
export async function signServiceJwt(options: {
  privateKeyPem: string;
  issuer: string;
  subject: string;
  audience: string;
  scope: string;
  ttlSeconds?: number;
}): Promise<string> {
  const key = createPrivateKey(options.privateKeyPem.replace(/\\n/g, "\n"));
  const ttl = options.ttlSeconds ?? 120;
  return new SignJWT({ scope: options.scope })
    .setProtectedHeader({ alg: "RS256", typ: "service+jwt" })
    .setIssuer(options.issuer.replace(/\/$/, ""))
    .setSubject(options.subject)
    .setAudience(options.audience)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(key);
}
