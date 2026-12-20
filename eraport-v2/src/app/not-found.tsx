export default function TidakDitemukan() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="max-w-md rounded-2xl border bg-card p-6">
        <h1 className="text-xl font-semibold">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm text-muted-foreground">Alamat yang Anda buka tidak tersedia di eRapor.</p>
        <a href="/" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">Ke beranda eRapor</a>
      </div>
    </main>
  );
}
