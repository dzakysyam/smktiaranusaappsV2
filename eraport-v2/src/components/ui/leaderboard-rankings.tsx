"use client";

/**
 * Daftar peringkat dengan paginasi. File asli `leaderboard-rankings.tsx` tidak ikut terkirim; ini padanan
 * buatan sendiri mengikuti screenshot (mahkota 1-3, inisial, baris pengguna disorot, "Tampilkan 10",
 * "Halaman x dari y"). Semua kontrol bisa dipakai dengan keyboard dan sentuhan.
 */
import * as React from "react";
import { ChevronLeft, ChevronRight, Crown } from "lucide-react";
import { cn, formatNilai, inisial } from "@/lib/utils";

export interface LeaderboardRankingItem {
  userId: string;
  rank: number;
  userName: string;
  byline?: string;
  value: number;
  displayed?: boolean;
}

interface LeaderboardRankingsProps extends React.HTMLAttributes<HTMLDivElement> {
  rankings: LeaderboardRankingItem[];
  currentUserId?: string;
  showPagination?: boolean;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  formatValue?: (v: number) => string;
  valueLabel?: string;
}

const MAHKOTA: Record<number, string> = { 1: "text-emas", 2: "text-perak", 3: "text-perunggu" };

export function LeaderboardRankings({
  rankings,
  currentUserId,
  showPagination = false,
  defaultPageSize = 10,
  pageSizeOptions = [10, 20, 50],
  formatValue = formatNilai,
  valueLabel = "Rata-rata",
  className,
  ...props
}: LeaderboardRankingsProps) {
  const tampil = React.useMemo(() => rankings.filter((r) => r.displayed !== false), [rankings]);
  const [ukuran, setUkuran] = React.useState(defaultPageSize);
  const [halaman, setHalaman] = React.useState(1);
  const total = Math.max(1, Math.ceil(tampil.length / ukuran));
  React.useEffect(() => {
    if (halaman > total) setHalaman(total);
  }, [halaman, total]);
  const awal = showPagination ? (halaman - 1) * ukuran : 0;
  const isi = showPagination ? tampil.slice(awal, awal + ukuran) : tampil;
  const idUkuran = React.useId();

  if (tampil.length === 0) {
    return (
      <div className={cn("rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground", className)} {...props}>
        Belum ada data peringkat untuk cakupan ini.
      </div>
    );
  }

  return (
    <div className={cn("overflow-hidden rounded-xl border bg-card", className)} {...props}>
      <ol className="divide-y" aria-label="Daftar peringkat">
        {isi.map((r) => {
          const saya = r.userId === currentUserId;
          return (
            <li
              key={r.userId}
              aria-current={saya ? "true" : undefined}
              className={cn("flex items-center gap-3 px-3 py-2.5 sm:px-4", saya && "relative z-[1] rounded-lg bg-zinc-50 outline-2 -outline-offset-2 outline-zinc-900")}
            >
              <span className="flex w-11 shrink-0 items-center gap-1 text-sm font-semibold tabular-nums">
                <span className="sr-only">Peringkat </span>
                {r.rank}
                {MAHKOTA[r.rank] ? <Crown className={cn("size-4", MAHKOTA[r.rank])} aria-hidden="true" /> : null}
              </span>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-700" aria-hidden="true">
                {inisial(r.userName)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {r.userName}
                  {saya ? <span className="ml-1.5 text-xs font-medium text-muted-foreground">(kamu)</span> : null}
                </span>
                {r.byline ? <span className="block truncate text-xs text-muted-foreground">{r.byline}</span> : null}
              </span>
              <span className="shrink-0 text-right text-sm font-semibold tabular-nums">
                <span className="sr-only">{valueLabel} </span>
                {formatValue(r.value)}
              </span>
            </li>
          );
        })}
      </ol>
      {showPagination ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-zinc-50/60 px-3 py-2.5 sm:px-4">
          <label htmlFor={idUkuran} className="flex items-center gap-2 text-xs text-muted-foreground">
            Tampilkan
            <select
              id={idUkuran}
              value={ukuran}
              onChange={(e) => {
                setUkuran(Number(e.target.value));
                setHalaman(1);
              }}
              className="min-h-9 rounded-md border bg-card px-2 text-sm text-foreground"
            >
              {pageSizeOptions.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setHalaman((h) => Math.max(1, h - 1))}
              disabled={halaman <= 1}
              aria-label="Halaman sebelumnya"
              className="flex size-9 items-center justify-center rounded-md border bg-card disabled:opacity-40"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <span className="min-w-[7.5rem] text-center text-xs text-muted-foreground" aria-live="polite">
              Halaman {halaman} dari {total}
            </span>
            <button
              type="button"
              onClick={() => setHalaman((h) => Math.min(total, h + 1))}
              disabled={halaman >= total}
              aria-label="Halaman berikutnya"
              className="flex size-9 items-center justify-center rounded-md border bg-card disabled:opacity-40"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
