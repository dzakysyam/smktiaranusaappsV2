"use client";

import * as React from "react";

export class GalatApi extends Error {
  constructor(readonly status: number, pesan: string) {
    super(pesan);
  }
}

export async function panggil<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: "same-origin", cache: "no-store", ...init, headers: { accept: "application/json", ...(init?.body ? { "content-type": "application/json" } : {}), ...init?.headers } });
  if (res.status === 401 && typeof window !== "undefined") {
    window.location.assign(`/api/auth/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    throw new GalatApi(401, "Sesi berakhir, mengarahkan ke Humanis Insight…");
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new GalatApi(res.status, body.error ?? "Permintaan gagal.");
  return body as T;
}

const apiCache = new Map<string, { data: unknown; etag: string | null }>();

/**
 * Ambil data dari API. `intervalMs` mengaktifkan pembaruan berkala berbasis ETag/304 yang berhenti saat tab
 * disembunyikan. Bila polling latar belakang gagal, `gagalSinkron` menjadi true agar UI menampilkan fallback.
 */
export function useApi<T>(url: string | null, opsi: { intervalMs?: number } = {}) {
  const cached = url ? (apiCache.get(url) as { data: T; etag: string | null } | undefined) : undefined;
  const [data, setData] = React.useState<T | null>(cached ? cached.data : null);
  const [galat, setGalat] = React.useState<GalatApi | null>(null);
  const [memuat, setMemuat] = React.useState(Boolean(url) && !cached);
  const [sedangSegar, setSedangSegar] = React.useState(false);
  const [diperbarui, setDiperbarui] = React.useState<Date | null>(null);
  const [gagalSinkron, setGagalSinkron] = React.useState(false);
  const etag = React.useRef<string | null>(cached?.etag ?? null);

  const muat = React.useCallback(
    async (diam = false, paksa = false) => {
      if (!url) return;
      if (!diam) setSedangSegar(true);
      if (!diam && !apiCache.has(url)) setMemuat(true);
      try {
        if (paksa) etag.current = null;
        const res = await fetch(url, {
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            accept: "application/json",
            ...(etag.current && !paksa ? { "if-none-match": etag.current } : {}),
          },
        });
        if (res.status === 304) {
          setGagalSinkron(false);
          setDiperbarui(new Date());
          return;
        }
        if (res.status === 401) {
          apiCache.delete(url);
          window.location.assign(`/api/auth/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`);
          return;
        }
        const body = (await res.json().catch(() => ({}))) as T & { error?: string };
        if (!res.ok) throw new GalatApi(res.status, body.error ?? "Data gagal dimuat.");
        const nextEtag = res.headers.get("etag");
        etag.current = nextEtag;
        apiCache.set(url, { data: body, etag: nextEtag });
        setData(body);
        setGalat(null);
        setGagalSinkron(false);
        setDiperbarui(new Date());
      } catch (e) {
        if (!diam && !apiCache.has(url)) {
          setGalat(e instanceof GalatApi ? e : new GalatApi(0, "Tidak dapat terhubung ke server eRapor."));
        } else {
          setGagalSinkron(true);
        }
      } finally {
        if (!diam) {
          setMemuat(false);
          setSedangSegar(false);
        }
      }
    },
    [url],
  );

  React.useEffect(() => {
    const hit = url ? (apiCache.get(url) as { data: T; etag: string | null } | undefined) : undefined;
    if (hit) {
      setData(hit.data);
      etag.current = hit.etag;
      setMemuat(false);
      setGagalSinkron(false);
      void muat(true);
      return;
    }
    etag.current = null;
    setGagalSinkron(false);
    void muat(false);
  }, [muat, url]);

  React.useEffect(() => {
    if (!opsi.intervalMs || !url) return;
    let id = 0;
    const mulai = () => {
      window.clearInterval(id);
      id = window.setInterval(() => void muat(true), opsi.intervalMs);
    };
    const onVis = () => {
      if (document.hidden) window.clearInterval(id);
      else {
        void muat(true);
        mulai();
      }
    };
    mulai();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [muat, opsi.intervalMs, url]);

  const segarkan = React.useCallback(
    (diam = false) => muat(diam, !diam),
    [muat],
  );

  return { data, galat, memuat, sedangSegar, diperbarui, gagalSinkron, muatUlang: segarkan };
}
