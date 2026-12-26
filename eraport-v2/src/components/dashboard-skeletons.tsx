import type { ReactNode } from "react";

function Bone({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-muted ${className}`} />;
}

export function EraportShellSkeleton({
  label = "Memuat halaman eRapor",
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-background" role="status" aria-busy="true" aria-label={label}>
      <aside className="hidden w-60 shrink-0 border-r bg-card lg:flex lg:flex-col" aria-hidden="true">
        <div className="flex h-14 items-center gap-2.5 border-b px-4">
          <Bone className="size-9 rounded-xl" />
          <div className="space-y-1.5">
            <Bone className="h-3.5 w-16" />
            <Bone className="h-2.5 w-24 opacity-70" />
          </div>
        </div>
        <div className="flex-1 space-y-2 p-3">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <Bone key={i} className="h-9 w-full opacity-75" />
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b bg-card px-4 sm:px-6" aria-hidden="true">
          <Bone className="h-5 w-44" />
          <div className="flex items-center gap-2">
            <Bone className="size-9 rounded-full" />
            <Bone className="size-9 rounded-full" />
            <Bone className="h-9 w-28 rounded-full" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-24 sm:p-6 lg:pb-8">
          <div className="mb-5 space-y-2">
            <Bone className="h-7 w-56" />
            <Bone className="h-4 w-80 max-w-full opacity-70" />
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

export function EraportDasborSkeleton() {
  return (
    <EraportShellSkeleton label="Memuat Dasbor eRapor">
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border bg-card p-4 space-y-2.5">
              <Bone className="h-3 w-24 opacity-75" />
              <Bone className="h-7 w-20" />
              <Bone className="h-3 w-32 opacity-60" />
            </div>
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="rounded-2xl border bg-card p-5 lg:col-span-7 space-y-3">
            <Bone className="h-5 w-48" />
            {[0, 1, 2, 3].map((r) => (
              <Bone key={r} className="h-12 w-full opacity-70" />
            ))}
          </div>
          <div className="rounded-2xl border bg-card p-5 lg:col-span-5 space-y-3">
            <Bone className="h-5 w-40" />
            {[0, 1, 2, 3].map((r) => (
              <Bone key={r} className="h-12 w-full opacity-70" />
            ))}
          </div>
        </div>
      </div>
    </EraportShellSkeleton>
  );
}

export function EraportTableSkeleton({ label }: { label: string }) {
  return (
    <EraportShellSkeleton label={label}>
      <div className="space-y-4">
        <div className="rounded-2xl border bg-card p-4 flex flex-wrap gap-3">
          <Bone className="h-10 flex-1 min-w-[200px]" />
          <Bone className="h-10 w-40" />
          <Bone className="h-10 w-32" />
        </div>
        <div className="rounded-2xl border bg-card p-5 space-y-3">
          <Bone className="h-5 w-48" />
          {[0, 1, 2, 3, 4, 5].map((r) => (
            <Bone key={r} className="h-12 w-full opacity-70" />
          ))}
        </div>
      </div>
    </EraportShellSkeleton>
  );
}

export function EraportCardsSkeleton({ label }: { label: string }) {
  return (
    <EraportShellSkeleton label={label}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="rounded-2xl border bg-card p-4 space-y-3">
            <Bone className="h-5 w-36" />
            <Bone className="h-3.5 w-48 max-w-full opacity-70" />
            <Bone className="h-10 w-full opacity-80" />
          </div>
        ))}
      </div>
    </EraportShellSkeleton>
  );
}
