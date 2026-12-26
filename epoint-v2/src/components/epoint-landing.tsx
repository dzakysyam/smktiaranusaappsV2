'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { EkosistemMarquee } from '@/components/ekosistem-marquee';
import { SchoolFooter } from '@/components/school-footer';
import { NavbarLogoSticker } from '@/components/sticker-peel';
import { FloatingDockNav } from '@/components/ui/floating-dock-navigation';
import { LandingSkeletonOverlay } from '@/components/ui/landing-skeleton';
import FadeContent from '@/components/bits/fade-content';
import ScrollExpand from '@/components/bits/scroll-expand';
import { SKALA_PREDIKAT } from '@/domain/points';
import '@/app/epoint-landing.css';

const DomeGallery = dynamic(() => import('@/components/bits/dome-gallery'), {
  ssr: false,
  loading: () => <div style={{ width: '100%', height: '100%', background: '#141c27' }} />,
});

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
    desc: 'Skor awal baku 100 poin dihitung langsung dari riwayat nyata untuk menentukan predikat Sangat Baik, Baik, Cukup, hingga Perlu Pembinaan secara objektif.',
  },
  {
    code: '04',
    tag: 'Integrasi Pimpinan',
    title: 'Pemantauan Real-Time Humanis',
    desc: 'Kepala Sekolah memantau tren kedisiplinan dan siswa prioritas pembinaan lintas jurusan TJKT & MPLB lewat satu akses SSO sekolah.',
  },
] as const;

const SCALE = SKALA_PREDIKAT;

export function EpointLandingPage({
  humanisPortalUrl,
  oidcConfigured = true,
}: {
  humanisPortalUrl: string;
  oidcConfigured?: boolean;
}) {
  const [redirecting, setRedirecting] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const ssoHref = '/masuk?returnTo=%2F';
  const [dockActive, setDockActive] = useState('#beranda');

  useEffect(() => {
    const sections = ['beranda', 'galeri', 'fitur', 'skala'] as const;
    const syncHash = () => {
      const h = window.location.hash;
      if (sections.some((s) => `#${s}` === h)) setDockActive(h);
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && (sections as readonly string[]).includes(entry.target.id)) {
            setDockActive(`#${entry.target.id}`);
          }
        }
      },
      { rootMargin: '-35% 0px -45% 0px', threshold: 0 },
    );
    for (const id of sections) {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    }
    return () => {
      obs.disconnect();
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('popstate', syncHash);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 900) setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [mobileMenuOpen]);

  return (
    <div className="ep-land">
      <LandingSkeletonOverlay label="Memuat pratinjau E-Point" />
      {/* Top Header */}
      <header className="ep-nav-bar">
        <div className="ep-container ep-nav-inner">
          <a href="#beranda" className="ep-brand" onClick={() => setMobileMenuOpen(false)}>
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
            className="ep-btn-gold ep-desktop-cta"
          >
            {redirecting ? 'Mengarahkan...' : 'Masuk lewat SSO'}
          </a>

          <button
            type="button"
            className="ep-mobile-hamburger"
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
            aria-controls="ep-mobile-menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            {mobileMenuOpen ? (
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {mobileMenuOpen ? (
          <nav id="ep-mobile-menu" className="ep-mobile-dropdown" aria-label="Navigasi mobile E-Point">
            <a href="#galeri" onClick={() => setMobileMenuOpen(false)}>Galeri</a>
            <a href="#fitur" onClick={() => setMobileMenuOpen(false)}>Fitur</a>
            <a href="#skala" onClick={() => setMobileMenuOpen(false)}>Skala Poin</a>
            <a href={`${humanisPortalUrl}/modul`} onClick={() => setMobileMenuOpen(false)}>Portal SSO</a>
            <a
              href={oidcConfigured ? ssoHref : `${humanisPortalUrl}/masuk`}
              className="ep-mobile-cta"
              onClick={() => {
                if (oidcConfigured) setRedirecting(true);
                setMobileMenuOpen(false);
              }}
            >
              {redirecting ? 'Mengarahkan...' : 'Masuk lewat SSO'}
            </a>
          </nav>
        ) : null}
      </header>

      <main id="beranda">
        {/* Hero Band: Full-bleed ScrollExpand with HD WebP banner gede web copy2.jpg */}
        <section className="ep-scroll-hero" aria-label="Pengantar E-Point">
          <ScrollExpand
            src="/epoint-banner.webp"
            srcSet="/epoint-banner-960.webp 960w, /epoint-banner.webp 1425w"
            alt="Dewan Guru dan Pembina Karakter SMK Tiara Nusa One"
            title="E-Point SMK Tiara Nusa One"
            startWidth={42}
            startHeight={58}
            startRadius={24}
            endRadius={0}
            mediaZoom={1.35}
            scrollDistance={1.2}
            holdDistance={0.35}
            smoothing={0.1}
            overlayScrim={0.45}
            useWindowScroll
            enabled
          >
            <div className="ep-expand-content">
              <div className="ep-badge-row is-center">
                <span className="ep-badge-gold">KEDISIPLINAN &amp; PRESTASI</span>
                <span className="ep-badge-sub">SMK TIARA NUSA ONE</span>
              </div>

              <h1 className="ep-h1 is-center">
                Rekam Jejak Karakter, Kedisiplinan, dan <span>Prestasi Siswa</span>
              </h1>

              <p className="ep-lead is-center">
                Sistem E-Point SMK Tiara Nusa One menyatukan pencatatan pelanggaran tata tertib dan
                penghargaan prestasi siswa secara adil, transparan, dan terhubung langsung ke gerbang
                SSO Humanis Insight.
              </p>

              <div className="ep-hero-actions is-center">
                <a href="#skala" className="ep-btn-gold is-lg">
                  <span>Lihat Skala Poin</span>
                  <span aria-hidden="true">&rarr;</span>
                </a>
                <a href="#fitur" className="ep-btn-ghost is-lg">
                  Jelajahi Fitur
                </a>
              </div>

              <div className="ep-formula-bar is-glass">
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
            </div>
          </ScrollExpand>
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
              segments={18}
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

      <SchoolFooter
        loginHref={oidcConfigured ? ssoHref : `${humanisPortalUrl}/masuk`}
        humanisPortalUrl={humanisPortalUrl}
      />

      <FloatingDockNav
        ariaLabel="Navigasi cepat E-Point"
        items={[
          {
            label: 'Beranda',
            href: '#beranda',
            active: dockActive === '#beranda',
            onClick: () => setDockActive('#beranda'),
            icon: (
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
              </svg>
            ),
          },
          {
            label: 'Galeri',
            href: '#galeri',
            active: dockActive === '#galeri',
            onClick: () => setDockActive('#galeri'),
            icon: (
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="m21 15-5-5L5 21" />
              </svg>
            ),
          },
          {
            label: 'Fitur',
            href: '#fitur',
            active: dockActive === '#fitur',
            onClick: () => setDockActive('#fitur'),
            icon: (
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
              </svg>
            ),
          },
          {
            label: 'Skala Poin',
            href: '#skala',
            active: dockActive === '#skala',
            onClick: () => setDockActive('#skala'),
            icon: (
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20V10" />
                <path d="M18 20V4" />
                <path d="M6 20v-4" />
              </svg>
            ),
          },
          {
            label: 'Masuk SSO',
            href: oidcConfigured ? ssoHref : `${humanisPortalUrl}/masuk`,
            icon: (
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                <path d="m10 17 5-5-5-5" />
                <path d="M15 12H3" />
              </svg>
            ),
          },
        ]}
      />
    </div>
  );
}
