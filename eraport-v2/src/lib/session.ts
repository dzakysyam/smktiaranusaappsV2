/**
 * Sesi eRapor: cookie HttpOnly bertanda tangan HMAC, berisi identitas dari ID Token Humanis yang sudah diverifikasi.
 * Tidak ada login username/password kedua. Masa sesi 60 menit, setelah itu masuk ulang lewat Humanis.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { PERAN, type Peran } from "@/domain/akses";

export const SESSION_COOKIE_NAME = "eraport_session";
export const OIDC_FLOW_COOKIE_NAME = "eraport_oidc_flow";
export const SESSION_TTL_SECONDS = 3600;

export type SesiEraport = {
  readonly sub: string;
  readonly nama: string;
  readonly peran: Peran;
  readonly nip?: string;
  readonly username?: string;
  readonly nis?: string;
  readonly exp: number;
};

function rahasia(): string {
  const s = process.env.SESSION_SECRET?.trim();
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET minimal 32 karakter wajib di produksi");
  return "dev-only-eraport-local-session-secret-ganti-di-produksi";
}

export function signPayload<T extends object>(payload: T): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", rahasia()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifySignedPayload<T>(token: string | undefined): T | null {
  if (!token) return null;
  const [data, sig, lebih] = token.split(".");
  if (!data || !sig || lebih !== undefined) return null;
  try {
    const expected = Buffer.from(createHmac("sha256", rahasia()).update(data).digest("base64url"), "utf8");
    const actual = Buffer.from(sig, "utf8");
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    return JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

const teks = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

export function parseSessionCookieValue(raw: string | undefined, sekarangDetik = Math.floor(Date.now() / 1000)): SesiEraport | null {
  const p = verifySignedPayload<Partial<SesiEraport>>(raw);
  if (!p) return null;
  if (!teks(p.sub) || !teks(p.nama) || typeof p.exp !== "number" || !PERAN.includes(p.peran as Peran)) return null;
  if (p.exp <= sekarangDetik) return null;
  return { sub: p.sub!, nama: p.nama!, peran: p.peran as Peran, nip: teks(p.nip), username: teks(p.username), nis: teks(p.nis), exp: p.exp };
}

export function createSessionCookieValue(input: Omit<SesiEraport, "exp">): string {
  return signPayload<SesiEraport>({ ...input, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS });
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = (process.env.APP_ORIGIN?.trim() || "http://localhost:3304").replace(/\/$/, "");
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
  // Permintaan tanpa Origin/Referer untuk metode yang mengubah data ditolak.
  return false;
}
