import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "presta_session";
export const OIDC_FLOW_COOKIE_NAME = "presta_oidc_flow";
/** 30 menit; petugas piket memindai di pagi hari tanpa harus masuk ulang setiap 15 menit. */
export const SESSION_TTL_SECONDS = 1800;

export type PrestaSession = {
  readonly sub: string;
  readonly username: string;
  readonly name: string;
  readonly roles: readonly string[];
  /** Klaim studentId dari Humanis (= NIS PRESTA) untuk akun siswa. */
  readonly nis?: string | null;
  readonly exp: number;
  /** Ditulis oleh /api/auth/callback setelah alur OIDC Humanis selesai (satu-satunya jalan masuk). */
  readonly auth?: "sso";
};

function resolveSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET wajib diisi minimal 32 karakter di produksi");
  }
  return "dev-only-presta-local-session-secret-change-in-prod";
}

export function signPayload<T extends object>(payload: T): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", resolveSessionSecret()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifySignedPayload<T>(token: string | undefined): T | null {
  if (!token) return null;
  const [data, sig, extra] = token.split(".");
  if (!data || !sig || extra !== undefined) return null;
  try {
    const expected = createHmac("sha256", resolveSessionSecret()).update(data).digest();
    const actual = Buffer.from(sig, "base64url");
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    return JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function parseSessionCookieValue(raw: string | undefined, now = Date.now()): PrestaSession | null {
  const p = verifySignedPayload<Partial<PrestaSession>>(raw);
  if (!p) return null;
  if (typeof p.sub !== "string" || !p.sub || typeof p.username !== "string" || !p.username || typeof p.name !== "string") return null;
  if (!Array.isArray(p.roles) || typeof p.exp !== "number" || p.exp <= Math.floor(now / 1000)) return null;
  return {
    sub: p.sub,
    username: p.username,
    name: p.name,
    roles: p.roles.filter((r): r is string => typeof r === "string"),
    exp: p.exp,
    ...(typeof p.nis === "string" && p.nis.trim() ? { nis: p.nis.trim().slice(0, 40) } : {}),
    ...(p.auth === "sso" ? { auth: "sso" as const } : {}),
  };
}

export function createSessionCookieValue(input: Omit<PrestaSession, "exp">): string {
  return signPayload<PrestaSession>({ ...input, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS });
}

export async function getSession(): Promise<PrestaSession | null> {
  const store = await cookies();
  return parseSessionCookieValue(store.get(SESSION_COOKIE_NAME)?.value);
}

export function appOrigin(): string {
  return (process.env.APP_ORIGIN?.trim() || "http://localhost:3302").replace(/\/$/, "");
}

/** Mutasi hanya dari halaman Presta sendiri (pertahanan CSRF tambahan di atas cookie SameSite=Lax). */
export function isSameOriginRequest(request: Request): boolean {
  const origin = appOrigin();
  const reqOrigin = request.headers.get("origin");
  if (reqOrigin) return reqOrigin.replace(/\/$/, "") === origin;
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin === origin;
    } catch {
      return false;
    }
  }
  return false;
}
