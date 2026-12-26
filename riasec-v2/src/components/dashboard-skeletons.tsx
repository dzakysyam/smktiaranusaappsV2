import type { ReactNode } from "react";

function Bone({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-700/60 ${className}`} />;
}

export function RiasecShellSkeleton({
  label = "Memuat halaman RIASEC",
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <div className="fy-workspace flex min-h-screen" role="status" aria-busy="true" aria-label={label}>
      <aside className="no-print hidden w-[252px] shrink-0 bg-[#12231B] lg:block" aria-hidden="true">
        <div className="sticky top-0 flex h-screen flex-col">
          <div className="flex items-center gap-2.5 border-b border-white/10 p-3.5">
            <div className="h-9 w-9 animate-pulse rounded-xl bg-white/15" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-20 animate-pulse rounded bg-white/20" />
              <div className="h-2.5 w-28 animate-pulse rounded bg-white/10" />
            </div>
          </div>
          <div className="flex flex-col items-center gap-2 border-b border-white/10 px-3 py-4">
            <div className="h-12 w-12 animate-pulse rounded-full bg-[#1D7347]/50" />
            <div className="h-3.5 w-28 animate-pulse rounded bg-white/20" />
            <div className="h-2.5 w-20 animate-pulse rounded bg-white/10" />
          </div>
          <div className="space-y-2 p-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 w-full animate-pulse rounded-xl bg-white/10" />
            ))}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-6"
          style={{ backgroundColor: "var(--fy-surface, #ffffff)", borderColor: "var(--fy-line, #e2e8f0)" }}
          aria-hidden="true"
        >
          <div className="space-y-1.5">
            <Bone className="h-6 w-48" />
            <Bone className="h-3.5 w-64 max-w-full opacity-70" />
          </div>
          <div className="flex items-center gap-2">
            <Bone className="h-9 w-9 rounded-full" />
            <Bone className="h-9 w-9 rounded-full" />
            <Bone className="h-9 w-28 rounded-full" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-24 sm:p-6 lg:pb-8">{children}</main>
      </div>
    </div>
  );
}

export function RiasecBkDashboardSkeleton() {
  return (
    <RiasecShellSkeleton label="Memuat Dashboard BK RIASEC">
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <Bone className="h-3 w-24 opacity-70" />
              <Bone className="mt-3 h-8 w-20" />
              <Bone className="mt-2 h-3 w-32 opacity-60" />
            </div>
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 lg:col-span-7">
            <Bone className="h-5 w-48" />
            <div className="mt-4 grid grid-cols-6 items-end gap-3 h-40">
              {[72, 56, 84, 64, 48, 78].map((h, i) => (
                <div key={i} className="animate-pulse rounded-t-lg bg-[#1D7347]/20" style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 lg:col-span-5 space-y-3">
            <Bone className="h-5 w-40" />
            {[0, 1, 2, 3].map((i) => (
              <Bone key={i} className="h-11 w-full opacity-70" />
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
          <div className="flex flex-wrap gap-3">
            <Bone className="h-10 flex-1 min-w-[200px]" />
            <Bone className="h-10 w-40" />
          </div>
          {[0, 1, 2, 3, 4].map((r) => (
            <Bone key={r} className="h-12 w-full opacity-65" />
          ))}
        </div>
      </div>
    </RiasecShellSkeleton>
  );
}

export function RiasecMasterSkeleton() {
  return (
    <RiasecShellSkeleton label="Memuat Master Siswa RIASEC">
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 flex flex-wrap gap-3">
          <Bone className="h-10 flex-1 min-w-[200px]" />
          <Bone className="h-10 w-36" />
          <Bone className="h-10 w-36" />
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
          <Bone className="h-5 w-48" />
          {[0, 1, 2, 3, 4, 5].map((r) => (
            <Bone key={r} className="h-12 w-full opacity-65" />
          ))}
        </div>
      </div>
    </RiasecShellSkeleton>
  );
}

export function RiasecSiswaDetailSkeleton() {
  return (
    <RiasecShellSkeleton label="Memuat Detail Hasil RIASEC Siswa">
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <Bone className="h-6 w-56" />
            <Bone className="h-3.5 w-40 opacity-70" />
          </div>
          <Bone className="h-9 w-28 rounded-full bg-[#1D7347]/20" />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
            <Bone className="h-5 w-44" />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="space-y-1.5">
                <Bone className="h-3 w-28 opacity-70" />
                <Bone className="h-3.5 w-full rounded-full bg-[#1D7347]/20" />
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
            <Bone className="h-5 w-48" />
            {[0, 1, 2].map((i) => (
              <Bone key={i} className="h-16 w-full opacity-70" />
            ))}
          </div>
        </div>
      </div>
    </RiasecShellSkeleton>
  );
}

export function RiasecAsesmenSkeleton() {
  return (
    <RiasecShellSkeleton label="Memuat Asesmen RIASEC">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <Bone className="h-4 w-36" />
            <Bone className="h-4 w-16" />
          </div>
          <Bone className="h-2.5 w-full rounded-full bg-[#1D7347]/25" />
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-5">
          <Bone className="h-6 w-3/4" />
          <div className="grid grid-cols-5 gap-2.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <Bone key={i} className="h-14 w-full" />
            ))}
          </div>
          <div className="flex justify-between pt-2">
            <Bone className="h-10 w-28" />
            <Bone className="h-10 w-32 bg-[#1D7347]/25" />
          </div>
        </div>
      </div>
    </RiasecShellSkeleton>
  );
}

export function RiasecPengaturanSkeleton() {
  return (
    <RiasecShellSkeleton label="Memuat Pengaturan RIASEC">
      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
            <Bone className="h-10 w-10" />
            <Bone className="h-5 w-40" />
            <Bone className="h-4 w-64 max-w-full opacity-70" />
          </div>
        ))}
      </div>
    </RiasecShellSkeleton>
  );
}
