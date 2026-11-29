/** Pengirim outbox SENTRA dengan bounded retry + exponential backoff + jitter. */
export async function deliverReport(
  payload: unknown,
  eventId: string,
  config: {
    url: string;
    token: string;
    allowLocalhostHttp?: boolean;
    maxAttempts?: number;
    baseDelayMs?: number;
  },
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const url = new URL(config.url);
  const isLocalhost = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  const httpAllowed =
    Boolean(config.allowLocalhostHttp) &&
    process.env.NODE_ENV !== "production" &&
    url.protocol === "http:" &&
    isLocalhost;
  if (url.protocol !== "https:" && !httpAllowed) {
    throw Error("Tujuan laporan wajib HTTPS");
  }
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId)
  ) {
    throw Error("Kunci idempotensi tidak valid");
  }
  if (!config.token) throw Error("Token layanan kosong");
  const version = (payload as { version?: unknown } | null)?.version;
  if (!Number.isInteger(version)) throw Error("Versi laporan tidak valid");

  const maxAttempts = Math.max(1, config.maxAttempts ?? 3);
  const baseDelayMs = Math.max(0, config.baseDelayMs ?? 100);
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetcher(url, {
        method: "POST",
        redirect: "error",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${config.token}`,
          "idempotency-key": eventId,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) {
        const receipt: unknown = await response.json();
        if (
          !receipt ||
          typeof receipt !== "object" ||
          (receipt as { acceptedVersion?: unknown }).acceptedVersion !== version
        ) {
          throw Error("Konfirmasi versi laporan tidak cocok");
        }
        return;
      }

      const httpErr = Error(`Pengiriman gagal: HTTP ${response.status}`);
      if (response.status >= 400 && response.status < 500) {
        // Kesalahan klien/konflik/otorisasi tidak diulang otomatis
        throw httpErr;
      }
      lastError = httpErr;
    } catch (err) {
      const error = err instanceof Error ? err : Error("Gagal menghubungi Humanis");
      if (
        error.message === "Konfirmasi versi laporan tidak cocok" ||
        error.message.startsWith("Pengiriman gagal: HTTP 4")
      ) {
        throw error;
      }
      lastError = error;
    }

    if (attempt < maxAttempts && baseDelayMs > 0) {
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      const jitter = Math.floor(Math.random() * Math.max(1, Math.floor(baseDelayMs / 2)));
      await new Promise((resolve) => setTimeout(resolve, delay + jitter));
    }
  }

  throw lastError ?? Error("Pengiriman laporan gagal setelah batas percobaan ulang");
}
