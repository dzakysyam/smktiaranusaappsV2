'use client';

import { useState } from 'react';
import { EkosistemMarquee } from '@/components/ekosistem-marquee';
import { NavbarLogoSticker } from '@/components/sticker-peel';
import FadeContent from '@/components/bits/fade-content';
import DomeGallery from '@/components/bits/dome-gallery';
import '@/app/epoint-landing.css';

const GALLERY_IMAGES = [
  { src: '/gallery/dewan-guru.webp', alt: 'Dewan Guru & Pembina Karakter SMK Tiara Nusa One' },
  { src: '/gallery/gedung-sekolah.webp', alt: 'Gedung Utama SMK Tiara Nusa One' },
  { src: '/gallery/lab-komputer.webp', alt: 'Praktikum Laboratorium Komputer Siswa' },
  { src: '/gallery/kepala-sekolah.webp', alt: 'Pimpinan SMK Tiara Nusa One' },
  { src: '/gallery/lapangan-kampus.webp', alt: 'Lapangan Kegiatan Siswa SMK Tiara Nusa' },
  { src: '/gallery/hero-kampus.webp', alt: 'Lingkungan Sekolah SMK Tiara Nusa One' },
  { src: '/gallery/yayasan-tiara.webp', alt: 'Yayasan Tiara Utama' },
  { src: '/gallery/logo-tiara-nusa.webp', alt: 'Logo Resmi SMK Tiara Nusa One' },
  { src: '/gallery/ekosistem-epoint.webp', alt: 'Modul Kedisiplinan E-Point' },
  { src: '/gallery/ekosistem-presta.webp', alt: 'Modul Presensi QR PRESTA' },
  { src: '/gallery/ekosistem-alumni.webp', alt: 'Modul Tracer Study Alumni' },
  { src: '/gallery/ekosistem-riasec.webp', alt: 'Modul Pemetaan Minat RIASEC' },
];

const PILLARS = [
  {
    code: '01',
    tag: 'Pencatatan Pelanggaran',
    title: 'Multi-Kategori Terstruktur',
    desc: 'Petugas BK dan Kesiswaan mencatat pelanggaran ringan, sedang, hingga berat lengkap dengan bukti, tanggal, dan pengurangan poin otomatis.',
  },
  {
    code: '02',
    tag: 'Apresiasi Prestasi',
    title: 'Penghargaan & Poin Positif',
    desc: 'Keaktifan organisasi, lomba akademik, dan sikap teladan menambah poin prestasi siswa secara transparan agar pembinaan tetap berimbang.',
  },
  {
    code: '03',
    tag: 'Ambang Pembinaan',
    title: 'Predikat Otomatis & Tindak Lanjut',
    desc: 'Skor awal baku 100 poin dihitung langsung dari riwayat nyata untuk menentukan predikat Baik, Pembinaan, hingga Peringatan secara objektif.',
  },
  {
    code: '04',
    tag: 'Integrasi Pimpinan',
    title: 'Pemantauan Real-Time Humanis',
    desc: 'Kepala Sekolah memantau tren kedisiplinan dan siswa prioritas pembinaan lintas jurusan TJKT & MPLB lewat satu akses SSO sekolah.',
  },
] as const;

const SCALE = [
  { range: '100+', label: 'Teladan & Berprestasi', tone: 'emerald', desc: 'Aktif berprestasi tanpa catatan pelanggaran berat.' },
  { range: '80 - 99', label: 'Baik & Terkendali', tone: 'gold', desc: 'Kedisiplinan terjaga, cukup pembinaan rutin wali kelas.' },
  { range: '50 - 79', label: 'Perlu Pembinaan BK', tone: 'amber', desc: 'Pendampingan konseling terjadwal bersama Guru BK.' },
  { range: '< 50', label: 'Peringatan Khusus', tone: 'danger', desc: 'Koordinasi langsung Kesiswaan, orang tua, dan pimpinan.' },
] as const;

export function EpointLandingPage({
  humanisPortalUrl,
  oidcConfigured = true,
}: {
  humanisPortalUrl: string;
  oidcConfigured?: boolean;
}) {
  const [redirecting, setRedirecting] = useState(false);
  const ssoHref = '/api/auth/login?returnTo=%2F';

  return (
    <div className="ep-land">
      {/* Top Header */}
      <header className="ep-nav-bar">
        <div className="ep-container ep-nav-inner">
          <a href="#beranda" className="ep-brand">
            <NavbarLogoSticker size={36} />
            <span className="ep-brand-text">
              <strong>E-Point</strong>
              <span>Tata Tertib &amp; Prestasi &middot; SMK Tiara Nusa One</span>
            </span>
          </a>

          <nav className="ep-nav-links" aria-label="Navigasi E-Point">
            <a href="#galeri">Galeri</a>
            <a href="#fitur">Fitur</a>
            <a href="#skala">Skala Poin</a>
            <a href={`${humanisPortalUrl}/modul`}>Portal SSO</a>
          </nav>

          <a
            href={oidcConfigured ? ssoHref : `${humanisPortalUrl}/masuk`}
            aria-busy={redirecting}
            onClick={() => oidcConfigured && setRedirecting(true)}
            className="ep-btn-gold"
          >
            {redirecting ? 'Mengarahkan...' : 'Masuk lewat SSO'}
          </a>
        </div>
      </header>

      <main id="beranda">
        {/* Hero Band */}
        <section className="ep-hero-band" aria-label="Pengantar E-Point">
          <div className="ep-container ep-hero-grid">
            <FadeContent
              effect="mist"
              duration={1.5}
              ease="power2.out"
              stagger={0.1}
              trigger="mount"
              className="ep-hero-copy"
            >
              <div className="ep-badge-row">
                <span className="ep-badge-gold">KEDISIPLINAN &amp; PRESTASI</span>
                <span className="ep-badge-sub">SMK TIARA NUSA ONE</span>
              </div>

              <h1 className="ep-h1">
                Rekam Jejak Karakter, Kedisiplinan, dan <span>Prestasi Siswa</span>
              </h1>

              <p className="ep-lead">
                Sistem E-Point SMK Tiara Nusa One menyatukan pencatatan pelanggaran tata tertib dan
                penghargaan prestasi siswa secara adil, transparan, dan terhubung langsung ke gerbang
                SSO Humanis Insight.
              </p>

              <div className="ep-hero-actions">
                <a href="#skala" className="ep-btn-gold is-lg">
                  <span>Lihat Skala Poin</span>
                  <span aria-hidden="true">&rarr;</span>
                </a>
                <a href="#fitur" className="ep-btn-ghost is-lg">
                  Jelajahi Fitur
                </a>
              </div>

              <div className="ep-formula-bar">
                <div>
                  <span className="ep-f-label">Skor Awal Baku</span>
                  <strong>100 Poin</strong>
                </div>
                <div className="ep-f-sep" aria-hidden="true" />
                <div>
                  <span className="ep-f-label">Rumus Transparan</span>
                  <strong>100 &minus; Pelanggaran + Prestasi</strong>
                </div>
                <div className="ep-f-sep" aria-hidden="true" />
                <div>
                  <span className="ep-f-label">Otentikasi</span>
                  <strong>OIDC PKCE SSO</strong>
                </div>
              </div>
            </FadeContent>

            <FadeContent
              effect="mist"
              duration={1.5}
              ease="power2.out"
              delay={0.12}
              trigger="mount"
              className="ep-hero-visual"
            >
              <figure className="ep-banner-frame">
                <img
                  src="/epoint-banner.webp"
                  alt="Dewan Guru dan Pembina Karakter SMK Tiara Nusa One"
                  width={1425}
                  height={600}
                  decoding="async"
                  fetchPriority="high"
                  className="ep-banner-img"
                />
                <figcaption className="ep-banner-caption">
                  <span>SMK Tiara Nusa One</span>
                  <strong>Dewan Guru &amp; Pembina Karakter Siswa</strong>
                </figcaption>
              </figure>
            </FadeContent>
          </div>
        </section>

        {/* Section 00: DomeGallery 3D Sekolah */}
        <section id="galeri" className="ep-dome-section" aria-labelledby="ep-dome-title">
          <div className="ep-container ep-dome-head">
            <div>
              <span className="ep-sec-kicker is-gold">GALERI KAMPUS &amp; KARAKTER</span>
              <h2 id="ep-dome-title">Lingkungan Pembinaan SMK Tiara Nusa One</h2>
            </div>
            <p className="ep-dome-hint">Seret kubah galeri ke kiri atau kanan, lalu klik foto untuk memperbesar.</p>
          </div>
          <div className="ep-dome-stage">
            <DomeGallery
              images={GALLERY_IMAGES}
              fit={0.8}
              minRadius={600}
              maxVerticalRotationDeg={0}
              segments={34}
              dragDampening={2}
              overlayBlurColor="#141c27"
              grayscale
            />
          </div>
        </section>

        {/* Section 01: Fitur Utama */}
        <section id="fitur" className="ep-section ep-section-light" aria-labelledby="ep-fitur-title">
          <div className="ep-container">
            <FadeContent effect="mist" duration={1.4} ease="power2.out" stagger={0.1} threshold={0.1}>
              <div className="ep-sec-head">
                <span className="ep-sec-kicker">01 / PEMBINAAN BERIMBANG</span>
                <h2 id="ep-fitur-title">Bukan sekadar poin pelanggaran, tapi peta tumbuh karakter siswa</h2>
                <p>
                  Setiap catatan kedisiplinan maupun prestasi tersimpan rapi dengan jejak audit petugas,
                  memudahkan BK, wali kelas, dan Kepala Sekolah mengambil langkah pembinaan tepat waktu.
                </p>
              </div>
            </FadeContent>

            <FadeContent
              effect="mist"
              duration={1.6}
              ease="power2.out"
              stagger={0.1}
              threshold={0.1}
              className="ep-pillars"
            >
              {PILLARS.map((item) => (
                <article key={item.code} className="ep-pillar-card">
                  <div className="ep-pillar-top">
                    <span className="ep-pillar-code">{item.code}</span>
                    <span className="ep-pillar-tag">{item.tag}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.desc}</p>
                </article>
              ))}
            </FadeContent>
          </div>
        </section>

        {/* Section 02: Skala Poin & Predikat */}
        <section id="skala" className="ep-section ep-section-dark" aria-labelledby="ep-skala-title">
          <div className="ep-container">
            <FadeContent effect="mist" duration={1.4} ease="power2.out" stagger={0.1} threshold={0.1}>
              <div className="ep-sec-head is-dark">
                <span className="ep-sec-kicker is-gold">02 / AMBANG PREDIKAT</span>
                <h2 id="ep-skala-title">Standar penilaian objektif di seluruh kelas dan jurusan</h2>
              </div>
            </FadeContent>

            <FadeContent
              effect="mist"
              duration={1.6}
              ease="power2.out"
              stagger={0.1}
              threshold={0.1}
              className="ep-scale-grid"
            >
              {SCALE.map((row) => (
                <div key={row.range} className={`ep-scale-card is-${row.tone}`}>
                  <span className="ep-scale-range">{row.range}</span>
                  <h3>{row.label}</h3>
                  <p>{row.desc}</p>
                </div>
              ))}
            </FadeContent>

            <FadeContent effect="mist" duration={1.5} ease="power2.out" threshold={0.1}>
              <div className="ep-cta-panel">
                <div>
                  <span className="ep-sec-kicker is-gold">GERBANG SSO SEKOLAH</span>
                  <h2>Masuk untuk mengelola catatan poin &amp; rekap pembinaan</h2>
                  <p>
                    Gunakan tombol Masuk lewat SSO di pojok kanan atas dengan akun resmi sekolah
                    untuk mengakses dasbor E-Point sesuai peran Anda.
                  </p>
                </div>
              </div>
            </FadeContent>
          </div>
        </section>
      </main>

      <EkosistemMarquee aktif="epoint" />

      <footer className="ep-footer">
        <div className="ep-container ep-footer-inner">
          <div>
            <strong>E-Point</strong> &middot; SMK Tiara Nusa One &middot; Jl. Raya Sawangan No. 12, Depok
          </div>
          <div className="ep-footer-links">
            <a href={`${humanisPortalUrl}/modul`}>Portal Humanis Insight</a>
            <a href="#beranda">Kembali ke atas</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
