"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { GalatApi } from "./use-api";

const HUMANIS = (process.env.NEXT_PUBLIC_HUMANIS_URL || "http://localhost:3000").replace(/\/$/, "");

export function KepalaHalaman({ judul, deskripsi, aksi, children }: { judul: string; deskripsi?: React.ReactNode; aksi?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold leading-tight tracking-tight sm:text-2xl">{judul}</h1>
        {deskripsi ? <p className="mt-1 max-w-[68ch] text-sm text-muted-foreground">{deskripsi}</p> : null}
        {children}
      </div>
      {aksi ? <div className="flex flex-wrap gap-2">{aksi}</div> : null}
    </header>
  );
}

export function Memuat({
  label = "Memuat data…",
  varian = "default",
}: {
  label?: string;
  varian?: "default" | "dasbor" | "tabel" | "kartu";
}) {
  return (
    <div role="status" className="space-y-4" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      {varian === "kartu" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="rounded-2xl border bg-card p-4 space-y-3">
              <div className="h-4 w-32 animate-pulse rounded bg-muted" />
              <div className="h-3 w-48 max-w-full animate-pulse rounded bg-muted/70" />
              <div className="h-9 w-full animate-pulse rounded-lg bg-muted/80" />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-2xl border bg-card p-4 space-y-2.5">
                <div className="h-3 w-24 animate-pulse rounded bg-muted/80" />
                <div className="h-7 w-20 animate-pulse rounded bg-muted" />
                <div className="h-3 w-32 animate-pulse rounded bg-muted/60" />
              </div>
            ))}
          </div>
          <div className="rounded-2xl border bg-card p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="h-9 flex-1 min-w-[180px] animate-pulse rounded-lg bg-muted/80" />
              <div className="h-9 w-36 animate-pulse rounded-lg bg-muted/80" />
            </div>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-12 w-full animate-pulse rounded-xl bg-muted/70" />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function Kosong({ judul, children, className }: { judul: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-xl border border-dashed bg-card p-6 text-sm", className)}>
      <p className="font-semibold">{judul}</p>
      {children ? <div className="mt-1 text-muted-foreground">{children}</div> : null}
    </div>
  );
}

export function PesanGalat({ galat, coba }: { galat: GalatApi; coba?: () => void }) {
  if (galat.status === 403) return <Ditolak pesan={galat.message} />;
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
      <p className="font-semibold">Data belum bisa ditampilkan</p>
      <p className="mt-1">{galat.message}</p>
      {coba ? (
        <button type="button" onClick={coba} className="mt-3 min-h-10 rounded-lg border border-red-300 bg-white px-3 font-semibold">
          Coba lagi
        </button>
      ) : null}
    </div>
  );
}

export function Ditolak({ pesan = "Halaman ini tidak tersedia untuk peran Anda." }: { pesan?: string }) {
  return (
    <div role="alert" className="max-w-lg rounded-2xl border bg-card p-6">
      <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800">Akses ditolak</span>
      <p className="mt-3 text-sm text-muted-foreground">{pesan}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={`${HUMANIS}/modul`} className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
          Kembali ke Humanis Insight
        </a>
        <a href="/dasbor" className="inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-semibold">
          Ke dasbor
        </a>
      </div>
    </div>
  );
}

export function Angka({ label, nilai, keterangan, nada }: { label: string; nilai: React.ReactNode; keterangan?: React.ReactNode; nada?: "bahaya" | "peringatan" | "sukses" }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold tabular-nums", nada === "bahaya" && "text-red-700", nada === "peringatan" && "text-amber-700", nada === "sukses" && "text-green-700")}>{nilai}</p>
      {keterangan ? <p className="mt-1 text-xs text-muted-foreground">{keterangan}</p> : null}
    </div>
  );
}

export function Bilah({ persen, label }: { persen: number; label: string }) {
  return (
    <div className="flex items-center gap-2" role="img" aria-label={`${label}: ${persen}%`}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", persen >= 100 ? "bg-green-600" : persen >= 60 ? "bg-blue-600" : "bg-amber-500")} style={{ width: `${Math.min(100, persen)}%` }} />
      </div>
      <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{persen}%</span>
    </div>
  );
}

export function StatusPembaruan({
  diperbarui,
  gagalSinkron,
  intervalDetik = 15,
  onMuatUlang,
}: {
  diperbarui: Date | null;
  gagalSinkron: boolean;
  intervalDetik?: number;
  onMuatUlang: () => void | Promise<unknown>;
}) {
  const [menyegarkan, setMenyegarkan] = React.useState(false);
  const jam = diperbarui
    ? diperbarui.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Jakarta" })
    : "–";

  const klikSegarkan = async () => {
    setMenyegarkan(true);
    try {
      await Promise.resolve(onMuatUlang());
    } finally {
      window.setTimeout(() => setMenyegarkan(false), 320);
    }
  };

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
      <span>
        Data diperbarui otomatis · Terakhir diperiksa:{" "}
        <span className="font-medium text-foreground tabular-nums">{jam}</span>
      </span>
      {gagalSinkron ? (
        <span role="status" className="flex items-center gap-2 text-amber-600">
          <span>Sinkron otomatis tertunda.</span>
          <button
            type="button"
            disabled={menyegarkan}
            onClick={() => void klikSegarkan()}
            className="inline-flex min-h-8 cursor-pointer select-none items-center gap-1.5 rounded-md border border-amber-500/40 bg-card px-2.5 font-semibold text-amber-600 transition-colors hover:bg-accent active:scale-[0.98] disabled:opacity-60"
          >
            <RefreshCw className={cn("size-3.5", menyegarkan && "animate-spin")} aria-hidden="true" />
            <span>{menyegarkan ? "Memuat…" : "Muat ulang"}</span>
          </button>
        </span>
      ) : (
        <button
          type="button"
          disabled={menyegarkan}
          onClick={() => void klikSegarkan()}
          className="inline-flex min-h-8 cursor-pointer select-none items-center gap-1.5 rounded-md border bg-card px-2.5 font-semibold text-foreground transition-colors hover:bg-accent active:scale-[0.98] disabled:opacity-60"
        >
          <RefreshCw className={cn("size-3.5", menyegarkan && "animate-spin")} aria-hidden="true" />
          <span>{menyegarkan ? "Menyegarkan…" : "Segarkan"}</span>
        </button>
      )}
    </div>
  );
}
