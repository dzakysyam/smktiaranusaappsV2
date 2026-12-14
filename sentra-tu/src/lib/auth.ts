import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import * as oidc from "openid-client";
import type { Role, Actor } from "./workflow";
import { resolveSentraRole } from "./roles";

const SENTRA_ROLES: readonly Role[] = ["tu_staff", "tu_head", "tu_verifier", "principal", "admin"];

const secret = () => {
  const x = process.env.SESSION_KEY;
  if (!x || !/^([a-f0-9]{64})$/i.test(x)) {
    throw Error("SESSION_KEY wajib 64 digit heksadesimal");
  }
  return Buffer.from(x, "hex");
};

export function seal(data: unknown) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", secret(), iv);
  const bytes = Buffer.concat([c.update(JSON.stringify(data), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), bytes]).toString("base64url");
}

export function unseal<T>(value: string): T | null {
  try {
    const bytes = Buffer.from(value, "base64url");
    const d = createDecipheriv("aes-256-gcm", secret(), bytes.subarray(0, 12));
    d.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(bytes.subarray(28)), d.final()]).toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function safeReturn(value: string | null) {
  return value?.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : "/surat";
}

/** auth "sso" ditulis oleh /api/auth/callback setelah alur OIDC Humanis selesai. */
export type Session = { actor: Actor; expires: number; auth?: "sso" };

export function parseSessionDetail(value: string | undefined): { actor: Actor; sso: boolean } | null {
  if (!value) return null;
  const s = unseal<Session>(value);
  return s && s.expires > Date.now() && SENTRA_ROLES.includes(s.actor.role)
    ? { actor: s.actor, sso: s.auth === "sso" }
    : null;
}

export function parseSession(value: string | undefined): Actor | null {
  return parseSessionDetail(value)?.actor ?? null;
}

let cachedIssuer: string | undefined;
let config: Promise<oidc.Configuration> | undefined;

export function oidcConfig() {
  const issuer = process.env.OIDC_ISSUER!;
  if (config && cachedIssuer === issuer) return config;
  cachedIssuer = issuer;

  const issuerUrl = new URL(issuer);
  // Issuer HTTP hanya untuk loopback, dan di production hanya bila SENTRA sendiri juga
  // berjalan di loopback (uji lokal `next start`). Deployment sungguhan wajib HTTPS.
  const allowLocalHttp =
    isLoopbackHttpOrigin(issuerUrl.origin) &&
    (process.env.NODE_ENV !== "production" || isLoopbackHttpOrigin(appOrigin()));

  config = oidc
    .discovery(
      issuerUrl,
      process.env.OIDC_CLIENT_ID!,
      process.env.OIDC_CLIENT_SECRET || undefined,
      undefined,
      allowLocalHttp ? { execute: [oidc.allowInsecureRequests] } : undefined,
    )
    .catch((err) => {
      config = undefined;
      throw err;
    });

  return config;
}

export function appOrigin() {
  return (process.env.APP_ORIGIN || "http://localhost:3100").replace(/\/$/, "");
}

export function oidcRedirect() {
  return `${appOrigin()}/api/auth/callback`;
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

/**
 * Role SENTRA dari klaim userinfo Humanis. Hanya role kanonis pusat yang dibaca;
 * klaim turunan (tu_staff, tu_verifier, principal) diabaikan. tu_verifier hanya
 * diberikan bila hasVerifierAssignment bernilai true (penugasan aktif di SENTRA).
 */
export function roleFromClaims(
  claims: Record<string, unknown>,
  hasVerifierAssignment = false,
): Role | null {
  return resolveSentraRole(claims.roles, hasVerifierAssignment);
}
