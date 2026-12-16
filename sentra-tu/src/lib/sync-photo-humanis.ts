import { signServiceJwt } from "@/lib/service-jwt";
import { sniffPhoto, type PhotoMime } from "@/lib/profile-photo";

type SyncConfig = {
  url: string;
  privateKeyPem: string;
  issuer: string;
  audience: string;
};

function readConfig(): SyncConfig | null {
  const issuer = process.env.OIDC_ISSUER?.trim().replace(/\/$/, "");
  const privateKeyPem = process.env.SERVICE_PRIVATE_KEY_PEM?.trim();
  if (!issuer || !privateKeyPem) return null;
  const url = `${issuer}/api/v1/integrations/profile-photo`;
  const parsed = new URL(url);
  const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !(local && process.env.NODE_ENV !== "production")) return null;
  return {
    url,
    privateKeyPem,
    issuer,
    audience: process.env.OIDC_SERVICE_AUDIENCE?.trim() || "smk-tiara-nusa-services",
  };
}

async function authHeaders(config: SyncConfig, subject: string, username?: string): Promise<Record<string, string>> {
  const token = await signServiceJwt({
    privateKeyPem: config.privateKeyPem,
    issuer: config.issuer,
    subject: "sentra-tu",
    audience: config.audience,
    scope: "profile:sync",
  });
  const headers: Record<string, string> = {
    authorization: `Bearer ${token}`,
    "x-profile-subject": subject,
  };
  if (username) headers["x-profile-username"] = username;
  return headers;
}

export async function fetchPhotoMetaFromHumanis(params: {
  subject: string;
  username?: string;
}): Promise<{ available: boolean; photoVersion: number | null }> {
  const config = readConfig();
  if (!config || !params.subject) return { available: false, photoVersion: null };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2_500);
  try {
    const headers = await authHeaders(config, params.subject, params.username);
    const res = await fetch(`${config.url}?meta=1`, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return { available: false, photoVersion: null };
    const body = (await res.json().catch(() => null)) as { data?: { photoVersion?: number | null } } | null;
    const version = typeof body?.data?.photoVersion === "number" ? body.data.photoVersion : null;
    return { available: true, photoVersion: version };
  } catch {
    return { available: false, photoVersion: null };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPhotoFromHumanis(params: {
  subject: string;
  username?: string;
}): Promise<
  | { status: "ok"; bytes: Uint8Array; mime: PhotoMime; photoVersion: number | null }
  | { status: "not_found" }
  | { status: "unavailable" }
> {
  const config = readConfig();
  if (!config || !params.subject) return { status: "unavailable" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4_000);
  try {
    const headers = await authHeaders(config, params.subject, params.username);
    const res = await fetch(config.url, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: controller.signal,
    });
    if (res.status === 404) return { status: "not_found" };
    if (!res.ok) return { status: "unavailable" };
    const bytes = new Uint8Array(await res.arrayBuffer());
    const mime = sniffPhoto(bytes);
    if (!mime) return { status: "unavailable" };
    const verHeader = Number(res.headers.get("x-photo-version") ?? "");
    return {
      status: "ok",
      bytes,
      mime,
      photoVersion: Number.isFinite(verHeader) && verHeader > 0 ? verHeader : null,
    };
  } catch {
    return { status: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

export async function syncPhotoToHumanis(params: {
  method: "PUT" | "DELETE";
  subject: string;
  username?: string;
  bytes?: Uint8Array;
  mime?: string;
}): Promise<{ synced: boolean; photoVersion: number | null } | null> {
  const config = readConfig();
  if (!config || !params.subject) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4_000);
  try {
    const headers = await authHeaders(config, params.subject, params.username);
    if (params.method === "PUT" && params.mime) headers["content-type"] = params.mime;
    const res = await fetch(config.url, {
      method: params.method,
      headers,
      body: params.method === "PUT" && params.bytes ? Buffer.from(params.bytes) : undefined,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const body = (await res.json().catch(() => null)) as {
      data?: { synced?: boolean; photoVersion?: number | null };
    } | null;
    return {
      synced: Boolean(body?.data?.synced),
      photoVersion: typeof body?.data?.photoVersion === "number" ? body.data.photoVersion : null,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
