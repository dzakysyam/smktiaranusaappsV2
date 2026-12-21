export default function Loading() {
  return (
    <div
      className="flex min-h-[50dvh] items-center justify-center p-6"
      role="status"
      aria-live="polite"
      aria-label="Memuat halaman"
    >
      <div className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-sm text-muted-foreground shadow-xs">
        <span
          className="inline-block size-4 animate-spin rounded-full border-2 border-zinc-300 border-t-[#123568]"
          aria-hidden="true"
        />
        <span>Memuat halaman eRapor…</span>
      </div>
    </div>
  );
}
