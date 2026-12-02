import Link from "next/link";
import { SentraRobotPoster } from "@/components/robot/SentraRobotPoster";

export default function NotFound() {
  return (
    <section className="not-found-shell" aria-labelledby="not-found-title">
      <div className="not-found-card">
        <SentraRobotPoster expression="shrug" size="md" staticOnly />
        <span className="desk-step-code num-col">404</span>
        <h1 id="not-found-title">Halaman tidak ditemukan</h1>
        <p className="sub-meta-line">
          Alamat yang Anda buka tidak tersedia di ruang kerja SENTRA, silakan kembali ke beranda atau masuk memakai akun sekolah
        </p>
        <div className="action-group" style={{ justifyContent: "center", marginTop: "1rem" }}>
          <Link href="/" className="button">
            Kembali ke beranda
          </Link>
          <Link href="/masuk" className="button button-secondary">
            Masuk ke SENTRA
          </Link>
        </div>
      </div>
    </section>
  );
}
