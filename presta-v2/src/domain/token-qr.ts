import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Token QR siswa.
 *
 * Isi QR hanya "TNP1-" + 22 karakter acak (128 bit). Tidak ada nama, NIS, atau nomor telepon.
 * - Pencarian memakai HMAC-SHA256(token) dengan rahasia server, jadi salinan database saja tidak
 *   cukup untuk membuat QR palsu yang cocok.
 * - Token disimpan juga dalam bentuk terenkripsi (AES-256-GCM) supaya kartu bisa dicetak ulang
 *   tanpa harus mengganti QR. Mencabut kartu membuat token lama ditolak selamanya.
 */
export const AWALAN_QR = "TNP1-";
const POLA_QR = /^TNP1-([A-Za-z0-9_-]{22})$/;

export function buatToken(): string {
  return randomBytes(16).toString("base64url");
}

export function isiQr(token: string): string {
  return `${AWALAN_QR}${token}`;
}

/** Ambil token dari teks hasil pindai. Pemindai USB sering menambah spasi atau enter. */
export function bacaIsiQr(teks: string): string | null {
  const m = POLA_QR.exec(teks.trim());
  return m ? (m[1] ?? null) : null;
}

function rahasiaDasar(env: Record<string, string | undefined> = process.env): string {
  const s = env.QR_TOKEN_SECRET?.trim();
  if (s && s.length >= 32) return s;
  if (env.NODE_ENV === "production") {
    throw new Error("QR_TOKEN_SECRET wajib diisi minimal 32 karakter di produksi.");
  }
  return "dev-only-presta-qr-secret-ganti-di-produksi-000";
}

function kunci(label: string, env?: Record<string, string | undefined>): Buffer {
  return createHash("sha256").update(`${label}\0${rahasiaDasar(env)}`).digest();
}

export function hashToken(token: string, env?: Record<string, string | undefined>): string {
  return createHmac("sha256", kunci("presta-qr-lookup", env)).update(token).digest("hex");
}

export function samaHash(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

export function enkripsiToken(token: string, env?: Record<string, string | undefined>): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", kunci("presta-qr-cipher", env), iv);
  const data = Buffer.concat([c.update(token, "utf8"), c.final()]);
  return `${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${data.toString("base64url")}`;
}

export function dekripsiToken(cipher: string, env?: Record<string, string | undefined>): string | null {
  const [iv, tag, data] = cipher.split(".");
  if (!iv || !tag || !data) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", kunci("presta-qr-cipher", env), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Potongan pendek untuk log diagnostik; tidak bisa dipakai membuat ulang token. */
export function jejakToken(token: string): string {
  return createHash("sha256").update(token).digest("hex").slice(0, 8);
}
