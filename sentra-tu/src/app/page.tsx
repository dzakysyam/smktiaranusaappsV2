import Link from "next/link";
import { HomeMediaHero } from "./home-media-hero";
import { HomepageSnap, MotionCard, ScrollReveal } from "./motion-system";
import { WorkflowStrip } from "./workflow-strip";

export default function Home() {
  return (
    <div className="landing-shell">
      <HomepageSnap />

      {/* 1. Pengenalan berbasis media gedung sekolah */}
      <HomeMediaHero />

      {/* 2. Layanan utama dengan komposisi Bento selektif */}
      <section id="layanan" className="home-section" data-snap-section aria-labelledby="services-title">
        <div className="home-container">
          <ScrollReveal>
            <div className="section-heading">
              <h2 id="services-title">Layanan utama Tata Usaha</h2>
              <p>
                Setiap menu kerja memakai akun petugas berizin, beranda ini hanya memuat informasi
                umum
              </p>
            </div>

            <div className="bento-grid">
              <MotionCard className="bento-tile bento-span-7 bento-featured" interactive>
                <div className="bento-tile-top">
                  <h3>Keuangan siswa</h3>
                  <span className="bento-tag">Fokus pengembangan</span>
                </div>
                <p>
                  Catat tagihan SPP, SPMB, dan pembayaran terverifikasi untuk memantau sisa
                  kewajiban tiap siswa
                </p>
                <ul className="bento-scope-list" aria-label="Cakupan keuangan siswa">
                  <li>Tagihan SPP dan SPMB</li>
                  <li>Verifikasi pembayaran terpisah</li>
                  <li>Rekap capaian per periode</li>
                </ul>
                <Link className="bento-link" href="/masuk?returnTo=%2Fkeuangan">
                  Buka keuangan
                </Link>
              </MotionCard>

              <MotionCard className="bento-tile bento-span-5" interactive>
                <h3>Surat keluar</h3>
                <p>
                  Susun draf surat, ajukan ke pemeriksa berbeda, dan pantau riwayat verifikasi
                </p>
                <Link className="bento-link" href="/masuk?returnTo=%2Fsurat">
                  Buka surat
                </Link>
              </MotionCard>

              <MotionCard className="bento-tile bento-span-5" interactive>
                <h3>Laporan TU</h3>
                <p>
                  Susun laporan berversi dari data TU beserta status kirim dan catatan revisi
                </p>
                <Link className="bento-link" href="/masuk?returnTo=%2Flaporan">
                  Buka laporan
                </Link>
              </MotionCard>

              <article className="bento-tile bento-span-7 bento-warm">
                <h3>Data resmi tetap di aplikasi bidang</h3>
                <p>
                  Transaksi, surat, dan keputusan final dikelola di SENTRA agar jejak audit TU tetap
                  utuh
                </p>
                <span className="bento-quiet-note">
                  Surat masuk, disposisi, dan arsip digital menyusul sesuai keputusan sekolah
                </span>
              </article>
            </div>

            {process.env.NODE_ENV === "development" && (
              <div className="module-preview" aria-label="Preview modul lokal">
                <div className="module-preview-heading">
                  <div>
                    <span className="badge badge-warning">PREVIEW / DATA DEMO</span>
                    <p>
                      Tampilan lokal memakai data contoh, bukan data sekolah, dengan semua aksi
                      dinonaktifkan
                    </p>
                  </div>
                  <Link className="button button-secondary button-sm" href="/preview/dashboard">
                    Buka preview dashboard
                  </Link>
                </div>

                <div className="module-preview-strip">
                  <div className="module-preview-item">
                    <strong>Surat keluar</strong>
                    <p>Draf, pengajuan, dan riwayat verifikasi</p>
                    <Link href="/preview/surat-keluar">Lihat preview surat</Link>
                  </div>
                  <div className="module-preview-item">
                    <strong>Laporan TU</strong>
                    <p>Versi laporan, sinkronisasi, dan keputusan</p>
                    <Link href="/preview/laporan">Lihat preview laporan</Link>
                  </div>
                  <div className="module-preview-item">
                    <strong>Keuangan siswa</strong>
                    <p>Tagihan, verifikasi pembayaran, dan rekap</p>
                    <Link href="/preview/keuangan">Lihat preview keuangan</Link>
                  </div>
                </div>
              </div>
            )}
          </ScrollReveal>
        </div>
      </section>

      {/* 3. Alur kerja tersemat di desktop, timeline vertikal di layar sempit */}
      <section
        id="alur"
        className="home-section home-section-muted workflow-section"
        data-snap-section
        aria-labelledby="workflow-title"
      >
        <div className="home-container">
          <WorkflowStrip />
        </div>
      </section>

      {/* 4. Hubungan SENTRA dengan Humanis Insight & manfaat */}
      <section id="manfaat" className="home-section" data-snap-section aria-labelledby="benefits-title">
        <div className="home-container">
          <ScrollReveal>
            <div className="relation-grid">
              <div className="relation-copy">
                <h2 id="benefits-title">Terhubung bertahap dengan Humanis Insight</h2>
                <p>
                  SENTRA menjadi ruang kerja harian petugas TU, sedangkan Humanis Insight
                  direncanakan sebagai portal SSO dan pemantauan ringkasan lintas bidang untuk
                  Kepala Sekolah
                </p>
                <p className="muted">
                  Integrasi SSO OIDC melalui Humanis Insight aktif pada lingkungan pengembangan dan
                  siap dihubungkan ke server sekolah setelah konfigurasi resmi tim IT
                </p>
              </div>

              <div className="benefit-stack">
                <article>
                  <h3>Administrasi lebih rapi</h3>
                  <p>Draf surat dan laporan berada dalam satu alur kerja yang tertib</p>
                </article>
                <article>
                  <h3>Proses kerja lebih cepat</h3>
                  <p>Petugas langsung melihat antrean yang perlu diperiksa tanpa pindah sistem</p>
                </article>
                <article>
                  <h3>Jejak keputusan lebih jelas</h3>
                  <p>Riwayat verifikasi dan versi laporan mudah ditinjau ulang kapan saja</p>
                </article>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 5. Aksi akhir */}
      <section id="mulai" className="home-cta-band" data-snap-section aria-labelledby="cta-title">
        <div className="home-container home-cta-inner">
          <div>
            <h2 id="cta-title">Cukup pakai satu akun sekolah</h2>
            <p>
              Masuk melalui akun resmi untuk mengelola surat keluar, laporan TU, dan keuangan siswa
              sesuai peran
            </p>
          </div>
          <Link className="button button-light" href="/masuk">
            Ke halaman masuk
          </Link>
        </div>
      </section>
    </div>
  );
}
