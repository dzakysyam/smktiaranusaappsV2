import { createPrivateKey, createSign, randomUUID } from "node:crypto";

/**
 * Mengambil daftar laporan yang belum dikirim bidang ini dari Humanis Insight
 * (GET /api/v1/integrations/compliance) dengan service+jwt RS256, scope compliance:read.
 * Kunci, issuer, dan audiens sama dengan jalur kirim laporan (SERVICE_PRIVATE_KEY_PEM, OIDC_ISSUER,
 * OIDC_SERVICE_AUDIENCE). Hasil disimpan 20 detik supaya polling banyak petugas tidak membebani Humanis.
 */
export type ReminderItem = {
  readonly kind: string;
  readonly severity: "TERLAMBAT" | "REVISI" | "BELUM";
  readonly title: string;
  readonly detail: string;
  readonly feedback: string | null;
  readonly sourceLabel: string;
  readonly dueAt: string | null;
};
export type ReminderResult = { readonly configured: boolean; readonly items: readonly ReminderItem[]; readonly generatedAt: string | null };

type Config = { url: string; privateKeyPem: string; issuer: string; audience: string; subject: string };

const SERVICE_SUBJECT = "tracer-study";
const CACHE_MS = 20_000;
let cache: { at: number; value: ReminderResult } | null = null;

export function readReminderConfig(env: Record<string, string | undefined> = process.env): Config | null {
  const issuer = env.OIDC_ISSUER?.trim().replace(/\/$/, "");
  const privateKeyPem = env.SERVICE_PRIVATE_KEY_PEM?.trim();
  if (!issuer || !privateKeyPem) return null;
  const url = env.HUMANIS_COMPLIANCE_URL?.trim() || `${issuer}/api/v1/integrations/compliance`;
  const parsed = new URL(url);
  const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !(local && env.NODE_ENV !== "production")) return null;
  return { url, privateKeyPem, issuer, audience: env.OIDC_SERVICE_AUDIENCE?.trim() || "smk-tiara-nusa-services", subject: SERVICE_SUBJECT };
}

export function signServiceToken(config: Config, now = Date.now()): string {
  const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const iat = Math.floor(now / 1000);
  const head = b64({ alg: "RS256", typ: "service+jwt" });
  const body = b64({ iss: config.issuer, sub: config.subject, aud: config.audience, scope: "compliance:read", jti: randomUUID(), iat, exp: iat + 120 });
  const signer = createSign("RSA-SHA256");
  signer.update(`${head}.${body}`);
  const sig = signer.sign(createPrivateKey(config.privateKeyPem.replace(/\\n/g, "\n"))).toString("base64url");
  return `${head}.${body}.${sig}`;
}

type ComplianceField = { readonly reminderEnabled: boolean; readonly items: readonly ReminderItem[] };

export async function loadReminders(
  config: Config | null = readReminderConfig(),
  fetcher: typeof fetch = fetch,
  now = Date.now(),
): Promise<ReminderResult> {
  if (!config) return { configured: false, items: [], generatedAt: null };
  if (cache && now - cache.at < CACHE_MS) return cache.value;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);
  try {
    const res = await fetcher(config.url, {
      headers: { authorization: `Bearer ${signServiceToken(config, now)}`, accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Humanis menjawab ${res.status}`);
    const body = (await res.json()) as { data?: { generatedAt?: string; fields?: ComplianceField[] } };
    const fields = body.data?.fields ?? [];
    const items = fields
      .filter(field => field.reminderEnabled)
      .flatMap(field => field.items)
      .map(item => ({
        kind: item.kind,
        severity: item.severity,
        title: item.title,
        detail: item.detail,
        feedback: item.feedback ?? null,
        sourceLabel: item.sourceLabel || "Humanis Insight",
        dueAt: item.dueAt ?? null,
      }));
    const value: ReminderResult = { configured: true, items, generatedAt: body.data?.generatedAt ?? null };
    cache = { at: now, value };
    return value;
  } finally {
    clearTimeout(timer);
  }
}

/** Kirim feedback / tanggapan ke Humanis Insight (memicu notifikasi Kepala Sekolah secara real-time). */
export async function sendFeedbackToHumanis(
  params: { authorName: string; authorRole: string; category?: "ARAHAN" | "REVISI" | "APRESIASI" | "BALASAN"; message: string },
  config: Config | null = readReminderConfig(),
  fetcher: typeof fetch = fetch,
): Promise<{ ok: boolean; error?: string }> {
  if (!config) return { ok: false, error: "Integrasi Humanis belum dikonfigurasi." };
  const feedbackUrl = `${config.issuer}/api/v1/integrations/feedback`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);
  try {
    const res = await fetcher(feedbackUrl, {
      method: "POST",
      headers: {
        authorization: `Bearer ${signServiceToken(config)}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        authorName: params.authorName,
        authorRole: params.authorRole,
        category: params.category ?? "BALASAN",
        message: params.message,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      return { ok: false, error: body?.error?.message ?? `Humanis menjawab ${res.status}` };
    }
    cache = null;
    return { ok: true };
  } catch {
    return { ok: false, error: "Humanis Insight belum bisa dihubungi." };
  } finally {
    clearTimeout(timer);
  }
}

/** Hanya untuk uji. */
export function resetReminderCache() {
  cache = null;
}
