import Link from "next/link";
import { SentraRobotPoster } from "@/components/robot/SentraRobotPoster";
import { CaretLeft } from "@/app/icons";

export default function NotFound() {
  return (
    <section className="nf-shell" aria-labelledby="not-found-title">
      <span className="nf-code" aria-hidden="true">
        404
      </span>
      <div className="nf-content">
        <div className="nf-visual">
          <SentraRobotPoster expression="shrug" size="lg" staticOnly />
        </div>
        <p className="nf-eyebrow">Kode 404</p>
        <h1 id="not-found-title">Halaman tidak ditemukan</h1>
        <p className="nf-lead">
          Alamat ini tidak tersedia di SENTRA. Periksa kembali tautannya atau kembali ke beranda
        </p>
        <Link href="/" className="button nf-cta">
          <CaretLeft size={16} weight="bold" aria-hidden="true" />
          <span>Kembali ke beranda</span>
        </Link>
        <p className="nf-alt">
          Sudah masuk? <Link href="/dashboard">Buka ruang kerja</Link>
        </p>
      </div>
    </section>
  );
}
