import { createPrivateKey, createSign, randomUUID } from "node:crypto";

export type ReminderItem = {
  readonly kind: string;
  readonly severity: "TERLAMBAT" | "REVISI" | "BELUM";
  readonly title: string;
  readonly detail: string;
  readonly feedback: string | null;
  readonly sourceLabel: string;
  readonly dueAt: string | null;
};

export type ReminderResult = {
  readonly configured: boolean;
  readonly items: readonly ReminderItem[];
  readonly generatedAt: string | null;
};

type ServiceConfig = {
  issuer: string;
  privateKeyPem: string;
  audience: string;
  subject: string;
};

const SERVICE_SUBJECT = "riasec-app";
const CACHE_MS = 20_000;
let reminderCache: { at: number; value: ReminderResult } | null = null;

function readServiceConfig(): ServiceConfig | null {
  const issuer = process.env.OIDC_ISSUER?.trim().replace(/\/$/, "");
  const privateKeyPem = process.env.SERVICE_PRIVATE_KEY_PEM?.trim();
  if (!issuer || !privateKeyPem) return null;
  return {
    issuer,
    privateKeyPem,
    audience: process.env.OIDC_SERVICE_AUDIENCE?.trim() || "smk-tiara-nusa-services",
    subject: SERVICE_SUBJECT,
  };
}

function signServiceToken(config: ServiceConfig, scope: string, now = Date.now()): string {
  const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const iat = Math.floor(now / 1000);
  const head = b64({ alg: "RS256", typ: "service+jwt" });
  const body = b64({
    iss: config.issuer,
    sub: config.subject,
    aud: config.audience,
    scope,
    jti: randomUUID(),
    iat,
    exp: iat + 120,
  });
  const signer = createSign("RSA-SHA256");
  signer.update(`${head}.${body}`);
  const sig = signer
    .sign(createPrivateKey(config.privateKeyPem.replace(/\\n/g, "\n")))
    .toString("base64url");
  return `${head}.${body}.${sig}`;
}

export async function loadReminders(): Promise<ReminderResult> {
  const config = readServiceConfig();
  if (!config) return { configured: false, items: [], generatedAt: null };
  const now = Date.now();
  if (reminderCache && now - reminderCache.at < CACHE_MS) return reminderCache.value;
  try {
    const res = await fetch(`${config.issuer}/api/v1/integrations/compliance`, {
      headers: {
        authorization: `Bearer ${signServiceToken(config, "compliance:read", now)}`,
        accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return { configured: true, items: [], generatedAt: null };
    const body = (await res.json()) as {
      data?: {
        generatedAt?: string;
        fields?: Array<{ reminderEnabled: boolean; items: ReminderItem[] }>;
      };
    };
    const items = (body.data?.fields ?? [])
      .filter((f) => f.reminderEnabled)
      .flatMap((f) => f.items)
      .map((item) => ({
        kind: item.kind,
        severity: item.severity,
        title: item.title,
        detail: item.detail,
        feedback: item.feedback ?? null,
        sourceLabel: item.sourceLabel || "Humanis Insight",
        dueAt: item.dueAt ?? null,
      }));
    const value: ReminderResult = {
      configured: true,
      items,
      generatedAt: body.data?.generatedAt ?? null,
    };
    reminderCache = { at: now, value };
    return value;
  } catch {
    return { configured: true, items: [], generatedAt: null };
  }
}

export async function sendFeedbackToHumanis(params: {
  authorName: string;
  authorRole: string;
  category: "ARAHAN" | "REVISI" | "APRESIASI" | "BALASAN";
  message: string;
}): Promise<{ ok: boolean; error?: string }> {
  const config = readServiceConfig();
  if (!config) return { ok: false, error: "Integrasi Humanis belum dikonfigurasi." };
  try {
    const res = await fetch(`${config.issuer}/api/v1/integrations/feedback`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${signServiceToken(config, "compliance:read")}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        moduleKey: "RIASEC",
        authorName: params.authorName,
        authorRole: params.authorRole,
        category: params.category,
        message: params.message,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      return { ok: false, error: errBody?.error?.message ?? "Gagal mengirim ke Humanis Insight." };
    }
    reminderCache = null;
    return { ok: true };
  } catch {
    return { ok: false, error: "Humanis Insight sedang tidak terjangkau." };
  }
}

export async function fetchPhotoFromHumanis(params: {
  subject: string;
  username?: string;
}): Promise<{ status: "ok"; mime: string; bytes: Buffer } | { status: "not_found" } | { status: "skip" }> {
  const config = readServiceConfig();
  if (!config) return { status: "skip" };
  try {
    const res = await fetch(`${config.issuer}/api/v1/integrations/profile-photo`, {
      headers: {
        authorization: `Bearer ${signServiceToken(config, "profile:sync")}`,
        "x-profile-subject": params.subject,
        ...(params.username ? { "x-profile-username": params.username } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (res.status === 404) return { status: "not_found" };
    if (!res.ok) return { status: "skip" };
    const mime = res.headers.get("content-type") || "image/jpeg";
    const bytes = Buffer.from(await res.arrayBuffer());
    return { status: "ok", mime, bytes };
  } catch {
    return { status: "skip" };
  }
}

export async function syncPhotoToHumanis(params: {
  method: "PUT" | "DELETE";
  subject: string;
  username?: string;
  bytes?: Buffer;
  mime?: string;
}): Promise<{ photoVersion?: number | null } | null> {
  const config = readServiceConfig();
  if (!config) return null;
  try {
    const res = await fetch(`${config.issuer}/api/v1/integrations/profile-photo`, {
      method: params.method,
      headers: {
        authorization: `Bearer ${signServiceToken(config, "profile:sync")}`,
        "x-profile-subject": params.subject,
        ...(params.username ? { "x-profile-username": params.username } : {}),
        ...(params.mime ? { "content-type": params.mime } : {}),
      },
      body: params.method === "PUT" && params.bytes ? new Uint8Array(params.bytes) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const body = (await res.json().catch(() => null)) as { data?: { photoVersion?: number | null } } | null;
    return { photoVersion: body?.data?.photoVersion ?? null };
  } catch {
    return null;
  }
}
