"use client";

import * as React from "react";
import { Bell, CheckCheck } from "lucide-react";
import { formatJam, formatTanggalIso } from "@/domain/kalender";
import { LABEL_JENIS_NOTIFIKASI, type Notifikasi } from "@/domain/notifikasi";
import { panggil, useApi } from "./use-api";

type DataNotif = { versi: number; belumDibaca: number; total: number; item: Notifikasi[]; diperbarui: string };

/** Panel lonceng notifikasi di header shell (polling ETag/304 tiap 15 detik saat tab aktif). */
export function NotifikasiBell() {
  const { data, gagalSinkron, muatUlang } = useApi<DataNotif>("/api/v1/notifikasi", { intervalMs: 15_000 });
  const [buka, setBuka] = React.useState(false);
  const [kirim, setKirim] = React.useState(false);
  const wrapRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!buka) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBuka(false);
    };
    const onKlik = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setBuka(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onKlik);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onKlik);
    };
  }, [buka]);

  async function tandai(payload: { ids?: string[]; semua?: boolean }) {
    setKirim(true);
    try {
      await panggil("/api/v1/notifikasi", { method: "POST", body: JSON.stringify(payload) });
      await muatUlang(false);
    } finally {
      setKirim(false);
    }
  }

  const belum = data?.belumDibaca ?? 0;
  const ringkas = (data?.item ?? []).slice(0, 6);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setBuka((v) => !v)}
        aria-expanded={buka}
        aria-haspopup="dialog"
        aria-label={belum > 0 ? `Notifikasi, ${belum} belum dibaca` : "Notifikasi"}
        className="relative flex size-11 items-center justify-center rounded-xl border bg-card text-foreground hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
      >
        <Bell className="size-[18px]" aria-hidden="true" />
        {belum > 0 ? (
          <span className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-5 text-white tabular-nums">
            {belum > 99 ? "99+" : belum}
          </span>
        ) : null}
      </button>

      {buka ? (
        <div
          role="dialog"
          aria-label="Ringkasan notifikasi"
          className="fixed top-16 right-4 z-50 w-[min(92vw,360px)] rounded-2xl border bg-card shadow-xl lg:absolute lg:top-13 lg:right-0"
        >
          <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
            <div>
              <p className="text-sm font-semibold">Notifikasi</p>
              <p className="text-xs text-muted-foreground">
                {belum} belum dibaca{gagalSinkron ? " · sinkron tertunda" : ""}
              </p>
            </div>
            {belum > 0 ? (
              <button
                type="button"
                disabled={kirim}
                onClick={() => void tandai({ semua: true })}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold hover:bg-zinc-100 disabled:opacity-50"
              >
                <CheckCheck className="size-3.5" aria-hidden="true" /> Tandai semua
              </button>
            ) : null}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {ringkas.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">Belum ada notifikasi.</p>
            ) : (
              <ul className="divide-y">
                {ringkas.map((n) => (
                  <li key={n.id} className={`px-4 py-3 text-sm ${n.dibacaPada ? "bg-card" : "bg-blue-50/60"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <a href={n.tautan} onClick={() => setBuka(false)} className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-muted-foreground uppercase">{LABEL_JENIS_NOTIFIKASI[n.jenis]}</p>
                        <p className="font-semibold leading-snug">{n.judul}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{n.ringkasan}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">{formatTanggalIso(n.dibuatPada)} {formatJam(n.dibuatPada)}</p>
                      </a>
                      {!n.dibacaPada ? (
                        <button
                          type="button"
                          disabled={kirim}
                          onClick={() => void tandai({ ids: [n.id] })}
                          className="shrink-0 rounded-md border bg-white px-2 py-1 text-[11px] font-semibold hover:bg-zinc-100 disabled:opacity-50"
                        >
                          Dibaca
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between border-t px-4 py-2.5 text-xs">
            <a href="/notifikasi" onClick={() => setBuka(false)} className="font-semibold underline underline-offset-4">
              Lihat semua notifikasi
            </a>
            <button type="button" onClick={() => setBuka(false)} className="min-h-8 rounded-md px-2 text-muted-foreground hover:bg-zinc-100">
              Tutup
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
