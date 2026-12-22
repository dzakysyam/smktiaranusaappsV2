import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { RiasecPermission, RiasecRole } from "./rbac";
import { hasPermission } from "./rbac";

export const SESSION_COOKIE_NAME = "riasec_session";
export const OIDC_FLOW_COOKIE_NAME = "riasec_oidc_flow";
export const SESSION_TTL_SECONDS = 3600; // 60 menit agar siswa nyaman menyelesaikan 84 pernyataan + refleksi

export type RiasecSession = {
  readonly sub: string;
  readonly name: string;
  readonly nis?: string;
  readonly nip?: string;
  readonly username?: string;
  readonly role: RiasecRole;
  readonly exp: number;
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
  return "dev-only-riasec-local-session-secret-change-in-prod";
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

export function parseSessionCookieValue(raw: string | undefined): RiasecSession | null {
  const parsed = verifySignedPayload<Partial<RiasecSession>>(raw);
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
  if (!["KEPALA_SEKOLAH", "ADMIN_IT", "BK", "SISWA"].includes(parsed.role)) {
    return null;
  }
  const now = Math.floor(Date.now() / 1000);
  if (parsed.exp <= now) return null;
  return {
    sub: parsed.sub,
    name: parsed.name,
    nis: typeof parsed.nis === "string" && parsed.nis ? parsed.nis : undefined,
    nip: typeof parsed.nip === "string" && parsed.nip ? parsed.nip : undefined,
    username: typeof parsed.username === "string" && parsed.username ? parsed.username : undefined,
    role: parsed.role as RiasecRole,
    exp: parsed.exp,
    ...(parsed.auth === "sso" ? { auth: "sso" as const } : {}),
  };
}

export function createSessionCookieValue(input: Omit<RiasecSession, "exp">): string {
  return signPayload<RiasecSession>({
    ...input,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  });
}

export async function getSession(): Promise<RiasecSession | null> {
  const store = await cookies();
  return parseSessionCookieValue(store.get(SESSION_COOKIE_NAME)?.value);
}

export async function requireApiPermission(
  permission: RiasecPermission,
): Promise<
  | { readonly ok: true; readonly session: RiasecSession }
  | { readonly ok: false; readonly response: NextResponse }
> {
  const session = await getSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sesi berakhir atau belum aktif. Silakan masuk melalui Humanis Insight." },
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
  const origin = (process.env.APP_ORIGIN?.trim() || "http://localhost:3203").replace(/\/$/, "");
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
