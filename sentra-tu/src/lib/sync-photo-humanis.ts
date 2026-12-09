import { signServiceJwt } from "@/lib/service-jwt";

export async function syncPhotoToHumanis(params: {
  method: "PUT" | "DELETE";
  subject: string;
  bytes?: Uint8Array;
  mime?: string;
}): Promise<void> {
  const issuer = process.env.OIDC_ISSUER?.trim().replace(/\/$/, "");
  const privateKeyPem = process.env.SERVICE_PRIVATE_KEY_PEM?.trim();
  if (!issuer || !privateKeyPem || !params.subject) return;

  const url = `${issuer}/api/v1/integrations/profile-photo`;
  const parsed = new URL(url);
  const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !(local && process.env.NODE_ENV !== "production")) return;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3_000);
  try {
    const token = await signServiceJwt({
      privateKeyPem,
      issuer,
      subject: "sentra-tu",
      audience: process.env.OIDC_SERVICE_AUDIENCE?.trim() || "smk-tiara-nusa-services",
      scope: "profile:sync",
    });
    const headers: Record<string, string> = {
      authorization: `Bearer ${token}`,
      "x-profile-subject": params.subject,
    };
    if (params.method === "PUT" && params.mime) headers["content-type"] = params.mime;
    await fetch(url, {
      method: params.method,
      headers,
      body: params.method === "PUT" && params.bytes ? Buffer.from(params.bytes) : undefined,
      signal: controller.signal,
    });
  } catch {
    // Sinkronisasi ke Humanis bersifat best-effort agar simpan foto lokal tidak terblokir.
  } finally {
    clearTimeout(timer);
  }
}
