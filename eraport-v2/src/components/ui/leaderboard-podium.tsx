"use client";

/**
 * Podium 3 besar. File asli `leaderboard-podium.tsx` tidak ikut terkirim; ini padanan buatan sendiri yang
 * mengikuti screenshot referensi (urutan visual 2-1-3, mahkota, inisial) dengan konteks akademik.
 * Avatar hanya inisial: tidak ada foto stok/Unsplash sebagai identitas siswa.
 */
import * as React from "react";
import { Crown } from "lucide-react";
import { cn, formatNilai, inisial } from "@/lib/utils";

export interface LeaderboardRanking {
  userId: string;
  userName: string;
  rank: number;
  value: number;
  byline?: string;
}

interface LeaderboardPodiumProps extends React.HTMLAttributes<HTMLDivElement> {
  rankings: LeaderboardRanking[];
  currentUserId?: string;
  formatValue?: (v: number) => string;
  valueLabel?: string;
}

const WARNA: Record<number, { batang: string; mahkota: string; angka: string }> = {
  1: { batang: "bg-amber-200/90", mahkota: "text-emas", angka: "text-amber-800" },
  2: { batang: "bg-zinc-200", mahkota: "text-perak", angka: "text-zinc-600" },
  3: { batang: "bg-orange-200/80", mahkota: "text-perunggu", angka: "text-orange-900" },
};
const TINGGI = ["h-28 sm:h-32", "h-20 sm:h-24", "h-16 sm:h-[4.5rem]"];

export function LeaderboardPodium({ rankings, currentUserId, formatValue = formatNilai, valueLabel = "Rata-rata", className, ...props }: LeaderboardPodiumProps) {
  const urut = [...rankings].sort((a, b) => a.rank - b.rank).slice(0, 3);
  if (urut.length === 0) {
    return (
      <div className={cn("rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground", className)} {...props}>
        Belum ada siswa dengan nilai mapel wajib yang lengkap.
      </div>
    );
  }
  // Susunan visual 2-1-3; posisi (bukan rank) menentukan tinggi agar peringkat sama tetap rapi.
  const tampil = [urut[1], urut[0], urut[2]].map((r, i) => ({ r, posisi: [1, 0, 2][i]! }));
  return (
    <div className={cn("grid grid-cols-3 items-end gap-2 sm:gap-3", className)} role="list" aria-label="Podium tiga besar" {...props}>
      {tampil.map(({ r, posisi }) =>
        r ? (
          <div key={r.userId} role="listitem" className="flex min-w-0 flex-col items-center text-center">
            <div className="relative mb-2">
              <span
                className={cn(
                  "flex size-12 items-center justify-center rounded-full border-2 border-card bg-zinc-100 text-sm font-semibold text-zinc-700 shadow-sm sm:size-14",
                  r.userId === currentUserId && "ring-2 ring-zinc-900 ring-offset-2",
                )}
                aria-hidden="true"
              >
                {inisial(r.userName)}
              </span>
              <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border bg-card">
                <Crown className={cn("size-3.5", (WARNA[r.rank] ?? WARNA[3]!).mahkota)} aria-hidden="true" />
              </span>
            </div>
            <p className="line-clamp-2 w-full px-1 text-[13px] leading-snug font-semibold break-words" title={r.userName}>
              {r.userName}
              {r.userId === currentUserId ? <span className="sr-only"> (kamu)</span> : null}
            </p>
            <p className="text-xs text-muted-foreground">
              <span className="sr-only">{valueLabel} </span>
              {formatValue(r.value)}
            </p>
            <div className={cn("mt-2 flex w-full items-start justify-center rounded-t-xl pt-2", TINGGI[posisi], (WARNA[r.rank] ?? WARNA[3]!).batang)}>
              <span className={cn("text-lg font-bold", (WARNA[r.rank] ?? WARNA[3]!).angka)}>
                <span className="sr-only">Peringkat </span>
                {r.rank}
              </span>
            </div>
          </div>
        ) : (
          <div key={`kosong-${posisi}`} aria-hidden="true" />
        ),
      )}
    </div>
  );
}
