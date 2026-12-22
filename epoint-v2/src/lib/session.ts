import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { EpointPermission, EpointRole } from "./rbac";
import { hasPermission } from "./rbac";

export const SESSION_COOKIE_NAME = "epoint_session";
export const OIDC_FLOW_COOKIE_NAME = "epoint_oidc_flow";
export const SESSION_TTL_SECONDS = 900; // 15 menit mengikuti SESSION_TIMEOUT_SECONDS E-Point lama

export type EpointSession = {
  readonly sub: string;
  readonly name: string;
  readonly nip?: string;
  readonly role: EpointRole;
  readonly exp: number;
  /** "sso" ditulis oleh /api/auth/callback setelah alur OIDC Humanis selesai (satu-satunya jalan masuk). */
  readonly auth?: "sso";
};

function resolveSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET wajib dikonfigurasi di produksi");
  }
  return "dev-only-epoint-local-session-secret-change-in-prod";
}

export function signPayload<T extends object>(payload: T): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", resolveSessionSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifySignedPayload<T>(token: string | undefined): T | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;
  try {
    const expected = createHmac("sha256", resolveSessionSecret()).update(data).digest();
    const actual = Buffer.from(sig, "base64url");
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      return null;
    }
    return JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function parseSessionCookieValue(raw: string | undefined): EpointSession | null {
  const parsed = verifySignedPayload<Partial<EpointSession>>(raw);
  if (!parsed) return null;
  if (
    typeof parsed.sub !== "string" ||
    !parsed.sub ||
    typeof parsed.name !== "string" ||
    !parsed.name ||
    typeof parsed.role !== "string" ||
    typeof parsed.exp !== "number"
  ) {
    return null;
  }
  if (!["KEPALA_SEKOLAH", "ADMIN_IT", "BK", "GURU"].includes(parsed.role)) {
    return null;
  }
  const now = Math.floor(Date.now() / 1000);
  if (parsed.exp <= now) return null;
  return {
    sub: parsed.sub,
    name: parsed.name,
    nip: typeof parsed.nip === "string" ? parsed.nip : undefined,
    role: parsed.role as EpointRole,
    exp: parsed.exp,
    ...(parsed.auth === "sso" ? { auth: "sso" as const } : {}),
  };
}

export function createSessionCookieValue(input: Omit<EpointSession, "exp">): string {
  return signPayload<EpointSession>({
    ...input,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  });
}

export async function getSession(): Promise<EpointSession | null> {
  const store = await cookies();
  return parseSessionCookieValue(store.get(SESSION_COOKIE_NAME)?.value);
}

export async function requireApiPermission(
  permission: EpointPermission,
): Promise<
  | { readonly ok: true; readonly session: EpointSession }
  | { readonly ok: false; readonly response: NextResponse }
> {
  const session = await getSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sesi belum aktif atau telah kedaluwarsa. Silakan masuk melalui Humanis Insight." },
        { status: 401 },
      ),
    };
  }
  if (!hasPermission(session.role, permission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Akses ditolak: peran Anda tidak memiliki izin untuk tindakan ini." },
        { status: 403 },
      ),
    };
  }
  return { ok: true, session };
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = (process.env.APP_ORIGIN?.trim() || "http://localhost:3202").replace(/\/$/, "");
  const reqOrigin = request.headers.get("origin");
  if (reqOrigin) {
    return reqOrigin.replace(/\/$/, "") === origin;
  }
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin === origin;
    } catch {
      return false;
    }
  }
  return true;
}
