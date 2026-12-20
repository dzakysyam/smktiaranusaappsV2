"use client";

/**
 * Diadaptasi dari referensi `leaderboard-card.tsx` (21st.dev): struktur props dan susunan sama
 * (judul + rentang tanggal + pilihan periode, podium, daftar berpaginasi), dengan perubahan:
 * - tanggal memakai id-ID / Asia/Jakarta, label berbahasa Indonesia;
 * - `rankings` boleh null (akun siswa: hanya podium + posisi sendiri, tanpa daftar siswa lain);
 * - slot `badge` untuk label BELUM RESMI dan `children` untuk keterangan rumus.
 */
import * as React from "react";
import { cn } from "@/lib/utils";
import { LeaderboardPodium, type LeaderboardRanking as LeaderboardPodiumRanking } from "@/components/ui/leaderboard-podium";
import { LeaderboardRankings, type LeaderboardRankingItem } from "@/components/ui/leaderboard-rankings";

interface LeaderboardRunOption {
  id: string;
  label: string;
}

interface LeaderboardCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title?: React.ReactNode;
  fromDate: string | Date;
  toDate: string | Date;
  podiumRankings: LeaderboardPodiumRanking[];
  rankings: LeaderboardRankingItem[] | null;
  currentUserId?: string;
  runOptions?: LeaderboardRunOption[];
  selectedRunId?: string;
  onRunChange?: (runId: string) => void;
  badge?: React.ReactNode;
  valueLabel?: string;
}

function formatRangeDate(date: string | Date) {
  const parsed = date instanceof Date ? date : /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00Z`) : new Date(date);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
}

const LeaderboardCard = React.forwardRef<HTMLDivElement, LeaderboardCardProps>(
  (
    { className, title = "Klasemen akademik", fromDate, toDate, podiumRankings, rankings, currentUserId, runOptions, selectedRunId, onRunChange, badge, valueLabel = "Rata-rata", children, ...props },
    ref,
  ) => {
    const fromLabel = formatRangeDate(fromDate);
    const toLabel = formatRangeDate(toDate);
    const resolvedRunId = selectedRunId ?? runOptions?.[0]?.id ?? "";
    const hasOnRunChange = Boolean(onRunChange);
    const [localRunId, setLocalRunId] = React.useState(resolvedRunId);
    const idPilih = React.useId();

    React.useEffect(() => {
      if (hasOnRunChange) return;
      setLocalRunId(resolvedRunId);
    }, [hasOnRunChange, resolvedRunId]);

    const activeRunId = hasOnRunChange ? resolvedRunId : localRunId;

    return (
      <div ref={ref} className={cn("rounded-2xl border bg-card p-4 shadow-sm sm:p-6", className)} {...props}>
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold sm:text-xl">{title}</h2>
              {badge}
            </div>
            <p className="text-sm text-muted-foreground">
              {fromLabel} – {toLabel}
            </p>
          </div>
          {runOptions && runOptions.length > 0 ? (
            <div className="flex min-w-0 max-w-full flex-col gap-1">
              <label htmlFor={idPilih} className="text-xs text-muted-foreground">
                Periode
              </label>
              <select
                id={idPilih}
                value={activeRunId}
                onChange={(e) => {
                  if (onRunChange) {
                    onRunChange(e.target.value);
                    return;
                  }
                  setLocalRunId(e.target.value);
                }}
                className="min-h-10 max-w-full rounded-md border bg-background px-3 text-sm text-foreground"
              >
                {runOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        <LeaderboardPodium rankings={podiumRankings} currentUserId={currentUserId} valueLabel={valueLabel} className="mb-5" />

        {children}

        {rankings ? <LeaderboardRankings rankings={rankings} currentUserId={currentUserId} valueLabel={valueLabel} showPagination defaultPageSize={10} /> : null}
      </div>
    );
  },
);

LeaderboardCard.displayName = "LeaderboardCard";

export { LeaderboardCard };
export type { LeaderboardCardProps, LeaderboardRunOption };
