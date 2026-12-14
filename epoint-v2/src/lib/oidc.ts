import {
  createHash,
  createPublicKey,
  createVerify,
  randomBytes,
  type JsonWebKey,
} from "node:crypto";

export type OidcFlowCookie = {
  readonly verifier: string;
  readonly state: string;
  readonly nonce: string;
  readonly returnTo: string;
  readonly expires: number;
};

export type OidcConfig = {
  readonly issuer: string;
  readonly clientId: string;
  readonly jwksUri: string;
  readonly origin: string;
};

export function readOidcConfig(): OidcConfig | null {
  const issuer = process.env.OIDC_ISSUER?.trim().replace(/\/$/, "");
  const clientId = process.env.OIDC_CLIENT_ID?.trim();
  if (!issuer || !clientId) return null;
  const origin = (process.env.APP_ORIGIN?.trim() || "http://localhost:3202").replace(/\/$/, "");
  const jwksUri = (process.env.OIDC_JWKS_URI?.trim() || `${issuer}/api/oidc/jwks`).replace(
    /\/$/,
    "",
  );
  return { issuer, clientId, jwksUri, origin };
}

export function safeReturnPath(value: string | null | undefined): string {
  if (!value) return "/";
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : "/";
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function createRandomStateOrNonce(): string {
  return randomBytes(24).toString("base64url");
}

export function verifyRs256TokenWithJwks(
  token: string,
  jwks: { keys: Array<JsonWebKey & { kid?: string; alg?: string }> },
  expected: { issuer: string; audience: string; nonce?: string },
): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, sigPart] = parts;
  if (!headerPart || !payloadPart || !sigPart) return null;

  try {
    const header = JSON.parse(Buffer.from(headerPart, "base64url").toString("utf8")) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== "RS256") return null;

    const jwk = jwks.keys.find((k) => !header.kid || k.kid === header.kid) ?? jwks.keys[0];
    if (!jwk) return null;

    const pub = createPublicKey({ key: jwk, format: "jwk" });
    const verifier = createVerify("RSA-SHA256");
    verifier.update(`${headerPart}.${payloadPart}`);
    verifier.end();
    if (!verifier.verify(pub, Buffer.from(sigPart, "base64url"))) return null;

    const payload = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8")) as Record<
      string,
      unknown
    >;
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== "number" || payload.exp <= now) return null;
    if (payload.iss !== expected.issuer.replace(/\/$/, "")) return null;

    const aud = payload.aud;
    const audOk = Array.isArray(aud) ? aud.includes(expected.audience) : aud === expected.audience;
    if (!audOk) return null;

    if (expected.nonce && payload.nonce !== expected.nonce) return null;
    return payload;
  } catch {
    return null;
  }
}

/**
 * Flag `secure` cookie sesi/alur OIDC.
 * Selalu aktif bila origin HTTPS. Di production hanya boleh nonaktif untuk origin
 * loopback HTTP (menjalankan `next start` di mesin lokal); origin lain fail-closed.
 */
export function shouldUseSecureCookie(origin: string): boolean {
  if (origin.startsWith("https://")) return true;
  if (process.env.NODE_ENV !== "production") return false;
  return !isLoopbackHttpOrigin(origin);
}

export function isLoopbackHttpOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  } catch {
    return false;
  }
}
