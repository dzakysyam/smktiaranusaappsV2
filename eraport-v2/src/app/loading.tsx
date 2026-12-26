export default function Loading() {
  return (
    <div
      className="mx-auto grid w-full max-w-6xl gap-4 p-6 animate-pulse"
      role="status"
      aria-busy="true"
      aria-label="Memuat halaman eRapor"
    >
      <div className="h-7 w-56 rounded-xl bg-zinc-200/80 dark:bg-zinc-800" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="h-24 rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/80" />
        <div className="h-24 rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/80" />
        <div className="h-24 rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/80" />
        <div className="h-24 rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/80" />
      </div>
      <div className="h-64 rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/70" />
    </div>
  );
}
