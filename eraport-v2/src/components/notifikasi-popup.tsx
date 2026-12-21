"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { BellRing } from "lucide-react";
import { formatJam, formatTanggalIso } from "@/domain/kalender";
import { LABEL_JENIS_NOTIFIKASI, type Notifikasi } from "@/domain/notifikasi";
import { useApi } from "./use-api";

type DataNotif = { versi: number; belumDibaca: number; total: number; item: Notifikasi[]; diperbarui: string };

const DISMISS_KEY = "eraport-notif-popup-dismissed-v1";

/**
 * Popup notifikasi tengah layar bergaya frosted glass (mengikuti pola portal bidang lain).
 * - Sumber data tunggal: `/api/v1/notifikasi` (sama dengan `NotifikasiBell` & `/notifikasi`).
 * - Hanya tampil jika ada notifikasi belum dibaca.
 * - Tidak muncul ulang untuk notifikasi yang sudah ditutup, kecuali muncul notifikasi belum dibaca baru.
 */
export function NotifikasiPopup() {
  const { data } = useApi<DataNotif>("/api/v1/notifikasi");
  const [terbuka, setTerbuka] = React.useState(false);

  const belumDibaca = React.useMemo(
    () => (data?.item ?? []).filter((n) => !n.dibacaPada),
    [data?.item],
  );
  const signature = React.useMemo(
    () => belumDibaca.map((n) => n.id).sort().join(","),
    [belumDibaca],
  );

  React.useEffect(() => {
    if (!signature) {
      setTerbuka(false);
      return;
    }
    try {
      const ditutup = window.sessionStorage.getItem(DISMISS_KEY);
      if (ditutup === signature) return;
    } catch {
      // Abaikan bila sessionStorage tidak tersedia.
    }
    const timer = window.setTimeout(() => setTerbuka(true), 350);
    return () => window.clearTimeout(timer);
  }, [signature]);

  const tutup = React.useCallback(() => {
    if (signature) {
      try {
        window.sessionStorage.setItem(DISMISS_KEY, signature);
      } catch {
        // Abaikan bila sessionStorage tidak tersedia.
      }
    }
    setTerbuka(false);
  }, [signature]);

  React.useEffect(() => {
    if (!terbuka) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") tutup();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [terbuka, tutup]);

  if (!terbuka || belumDibaca.length === 0 || typeof document === "undefined") return null;

  const ringkas = belumDibaca.slice(0, 3);

  return createPortal(
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) tutup();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="eraport-notif-popup-title"
        className="w-full max-w-md rounded-3xl border border-white/60 bg-white/92 p-6 shadow-[0_24px_64px_-16px_rgba(18,53,104,0.38)] backdrop-blur-xl"
      >
        <div className="flex items-start gap-3">
          <span
            className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#123568]/10 text-[#123568]"
            aria-hidden="true"
          >
            <BellRing className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.12em] text-[#123568] uppercase">
              Notifikasi eRapor
            </p>
            <h2 id="eraport-notif-popup-title" className="mt-0.5 text-lg font-bold text-zinc-900">
              {belumDibaca.length} notifikasi belum dibaca
            </h2>
            <p className="mt-1 text-xs text-zinc-600">
              Tinjau pembaruan terbaru terkait rapor, feedback, atau tindak lanjut akademik.
            </p>
          </div>
        </div>

        <ul className="mt-4 divide-y divide-zinc-200/80 rounded-2xl border border-zinc-200/80 bg-white/80">
          {ringkas.map((n) => (
            <li key={n.id} className="px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                <span className="font-semibold text-[#123568]">{LABEL_JENIS_NOTIFIKASI[n.jenis]}</span>
                <span>
                  {formatTanggalIso(n.dibuatPada)} · {formatJam(n.dibuatPada)}
                </span>
              </div>
              <p className="mt-0.5 text-sm font-semibold text-zinc-900">{n.judul}</p>
              <p className="mt-0.5 line-clamp-2 text-xs text-zinc-600">{n.ringkasan}</p>
            </li>
          ))}
        </ul>

        {belumDibaca.length > ringkas.length ? (
          <p className="mt-2 text-center text-xs text-zinc-500">
            +{belumDibaca.length - ringkas.length} notifikasi belum dibaca lainnya
          </p>
        ) : null}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={tutup}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
          >
            Tutup
          </button>
          <Link
            href="/notifikasi"
            onClick={tutup}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#123568] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0e2a53]"
          >
            Lihat notifikasi
          </Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}
