import Link from "next/link";

export default function TidakDitemukan() {
  return (
    <main className="login-shell">
      <section className="login-card" style={{ textAlign: "center", alignItems: "center" }}>
        <p className="login-eyebrow">404</p>
        <h1 style={{ fontSize: 24 }}>Halaman tidak ditemukan</h1>
        <p className="login-note">Alamat yang Anda buka tidak ada di Presta, atau data yang dicari sudah dihapus.</p>
        <Link href="/dasbor" className="btn btn-primary">Kembali ke dasbor</Link>
      </section>
    </main>
  );
}
