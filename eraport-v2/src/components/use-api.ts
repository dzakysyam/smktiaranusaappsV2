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

/**
 * Ambil data dari API. `intervalMs` mengaktifkan pembaruan berkala berbasis ETag/304 yang berhenti saat tab
 * disembunyikan. Bila polling latar belakang gagal, `gagalSinkron` menjadi true agar UI menampilkan fallback.
 */
export function useApi<T>(url: string | null, opsi: { intervalMs?: number } = {}) {
  const [data, setData] = React.useState<T | null>(null);
  const [galat, setGalat] = React.useState<GalatApi | null>(null);
  const [memuat, setMemuat] = React.useState(Boolean(url));
  const [diperbarui, setDiperbarui] = React.useState<Date | null>(null);
  const [gagalSinkron, setGagalSinkron] = React.useState(false);
  const etag = React.useRef<string | null>(null);

  const muat = React.useCallback(
    async (diam = false) => {
      if (!url) return;
      if (!diam) setMemuat(true);
      try {
        const res = await fetch(url, { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json", ...(diam && etag.current ? { "if-none-match": etag.current } : {}) } });
        if (res.status === 304) {
          setGagalSinkron(false);
          setDiperbarui(new Date());
          return;
        }
        if (res.status === 401) {
          window.location.assign(`/api/auth/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`);
          return;
        }
        const body = (await res.json().catch(() => ({}))) as T & { error?: string };
        if (!res.ok) throw new GalatApi(res.status, body.error ?? "Data gagal dimuat.");
        etag.current = res.headers.get("etag");
        setData(body);
        setGalat(null);
        setGagalSinkron(false);
        setDiperbarui(new Date());
      } catch (e) {
        if (!diam) {
          setGalat(e instanceof GalatApi ? e : new GalatApi(0, "Tidak dapat terhubung ke server eRapor."));
        } else {
          setGagalSinkron(true);
        }
      } finally {
        if (!diam) setMemuat(false);
      }
    },
    [url],
  );

  React.useEffect(() => {
    etag.current = null;
    setGagalSinkron(false);
    void muat();
  }, [muat]);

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

  return { data, galat, memuat, diperbarui, gagalSinkron, muatUlang: muat };
}
