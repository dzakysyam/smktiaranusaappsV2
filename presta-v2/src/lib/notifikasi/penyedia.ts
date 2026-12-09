import { kirimEmailSmtp, GalatSmtp, type KonfigSmtp } from "./smtp";

/**
 * Konfigurasi dan penyedia pengiriman notifikasi. Semua nonaktif bawaan: tanpa NOTIF_AKTIF=1
 * tidak ada pesan yang diantrekan sama sekali.
 *
 * WhatsApp:
 * - Fonnte  : POST https://api.fonnte.com/send, header Authorization: <token> (tanpa "Bearer"),
 *             form target, message, countryCode=62. Balasan JSON { status: boolean, reason?: string }.
 * - Wablas  : POST https://<server>.wablas.com/api/send-message, header Authorization: <token>.<secret_key>,
 *             form phone, message. Balasan JSON { status: boolean, message?: string }.
 */
export type PenyediaWa = "fonnte" | "wablas";

export type KonfigNotifikasi = {
  readonly aktif: boolean;
  readonly namaSekolah: string;
  readonly wa: { readonly penyedia: PenyediaWa; readonly token: string; readonly secret: string | null; readonly url: string } | null;
  readonly email: KonfigSmtp | null;
  /** Jeda antarpesan WhatsApp (ms) supaya nomor pengirim tidak dianggap spam. */
  readonly jedaWaMs: number;
};

type Env = Record<string, string | undefined>;

export function bacaKonfigNotifikasi(env: Env = process.env): KonfigNotifikasi {
  const aktif = env.NOTIF_AKTIF === "1";
  const namaSekolah = env.NOTIF_NAMA_SEKOLAH?.trim() || "SMK Tiara Nusa One";
  let wa: KonfigNotifikasi["wa"] = null;
  const penyedia = env.NOTIF_WA_PENYEDIA?.trim().toLowerCase();
  if ((penyedia === "fonnte" || penyedia === "wablas") && env.NOTIF_WA_TOKEN) {
    const url = penyedia === "fonnte" ? "https://api.fonnte.com/send" : (env.NOTIF_WABLAS_URL?.trim() || "");
    if (url.startsWith("https://")) wa = { penyedia, token: env.NOTIF_WA_TOKEN, secret: env.NOTIF_WA_SECRET || null, url };
  }
  let email: KonfigSmtp | null = null;
  if (env.SMTP_HOST && env.SMTP_FROM) {
    const port = Number(env.SMTP_PORT || "587");
    email = {
      host: env.SMTP_HOST,
      port,
      secure: env.SMTP_SECURE ? env.SMTP_SECURE === "1" : port === 465,
      user: env.SMTP_USER || null,
      pass: env.SMTP_PASS || null,
      from: env.SMTP_FROM,
      izinkanTanpaTls: env.SMTP_IZINKAN_TANPA_TLS === "1",
    };
  }
  return { aktif, namaSekolah, wa, email, jedaWaMs: Math.max(0, Number(env.NOTIF_WA_JEDA_MS || "1500")) };
}

/** Ringkasan aman untuk ditampilkan di halaman pengaturan (tanpa token atau sandi). */
export function ringkasKonfig(k: KonfigNotifikasi) {
  return {
    aktif: k.aktif,
    wa: k.wa ? { penyedia: k.wa.penyedia, server: new URL(k.wa.url).host } : null,
    email: k.email ? { host: k.email.host, port: k.email.port, pengirim: k.email.from } : null,
  };
}

export class GalatKirim extends Error {
  constructor(message: string, public readonly sementara: boolean) {
    super(message);
  }
}

type Fetch = typeof fetch;

export async function kirimWa(k: NonNullable<KonfigNotifikasi["wa"]>, tujuan: string, isi: string, f: Fetch = fetch): Promise<void> {
  const body = new URLSearchParams(k.penyedia === "fonnte" ? { target: tujuan, message: isi, countryCode: "62" } : { phone: tujuan, message: isi });
  const authorization = k.penyedia === "wablas" && k.secret ? `${k.token}.${k.secret}` : k.token;
  let res: Response;
  try {
    res = await f(k.url, {
      method: "POST",
      headers: { authorization, "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    throw new GalatKirim(`Penyedia WhatsApp tidak bisa dihubungi: ${e instanceof Error ? e.message : "galat jaringan"}`, true);
  }
  const teks = await res.text().catch(() => "");
  let json: { status?: unknown; reason?: unknown; message?: unknown } = {};
  try {
    json = JSON.parse(teks) as typeof json;
  } catch {
    /* balasan bukan JSON */
  }
  if (!res.ok || json.status !== true) {
    const alasan = String(json.reason ?? json.message ?? `HTTP ${res.status}`).slice(0, 200);
    throw new GalatKirim(`${k.penyedia} menolak: ${alasan}`, res.status >= 500 || res.status === 429);
  }
}

export async function kirimEmail(k: KonfigSmtp, tujuan: string, subjek: string, isi: string): Promise<void> {
  try {
    await kirimEmailSmtp(k, { ke: tujuan, subjek, isi });
  } catch (e) {
    if (e instanceof GalatSmtp) throw new GalatKirim(e.message, e.sementara);
    throw new GalatKirim(e instanceof Error ? e.message : "Galat SMTP", true);
  }
}
