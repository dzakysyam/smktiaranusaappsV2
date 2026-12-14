'use client';

import { useState } from 'react';
import { EkosistemMarquee } from '@/components/ekosistem-marquee';
import { NavbarLogoSticker } from '@/components/sticker-peel';
import HalftoneReveal, { type HalftoneMode } from '@/components/bits/halftone-reveal';
import { AnimatedContent, BlurText, CountUp, SpotlightCard } from '@/components/bits/react-bits';
import '@/app/tracer-landing.css';

const FEATURES = [
  {
    code: '01',
    badge: 'Lintas Angkatan',
    title: 'Peta Kegiatan Lulusan',
    desc: 'Pantau distribusi lulusan jurusan TJKT dan MPLB yang bekerja di industri, melanjutkan kuliah, berwirausaha, atau jalur kombinasi secara terstruktur.',
  },
  {
    code: '02',
    badge: 'Validasi Tim BK',
    title: 'Verifikasi & Kesesuaian Jurusan',
    desc: 'Tim Bimbingan & Konseling meninjau setiap respons alumni serta menilai relevansi pekerjaan atau studi lanjut terhadap kompetensi keahlian.',
  },
  {
    code: '03',
    badge: 'Pembaruan Mandiri',
    title: 'Kuesioner Cepat via Tautan Resmi',
    desc: 'Alumni memperbarui status karir dan instansi melalui tautan unik dari sekolah, lalu langsung masuk ke antrean verifikasi Tim BK.',
  },
  {
    code: '04',
    badge: 'Agregat Pimpinan',
    title: 'Sinkron ke Humanis Insight',
    desc: 'Statistik persentase keterserapan lulusan dikirim otomatis ke dasbor Kepala Sekolah dengan perlindungan penuh terhadap privasi individu.',
  },
] as const;

const STEPS = [
  {
    no: '01',
    title: 'Impor Daftar Lulusan',
    desc: 'Tim BK mengimpor daftar siswa lulus per angkatan dan jurusan melalui berkas CSV atau Excel.',
  },
  {
    no: '02',
    title: 'Alumni Isi Kuesioner',
    desc: 'Alumni membuka tautan pembaruan resmi atau masuk melalui SSO untuk mengisi kegiatan terkini.',
  },
  {
    no: '03',
    title: 'Verifikasi Tim BK',
    desc: 'Guru BK memvalidasi kelengkapan isian serta menetapkan tingkat kesesuaian kompetensi jurusan.',
  },
  {
    no: '04',
    title: 'Laporan Keterserapan',
    desc: 'Ringkasan persentase per jurusan dan angkatan tampil otomatis bagi pimpinan sekolah.',
  },
] as const;

const ROLES = [
  {
    badge: 'Operasional & Verifikasi',
    title: 'Bimbingan & Konseling',
    desc: 'Mengelola direktori lulusan, membagikan tautan kuesioner, memverifikasi respons alumni, dan menerbitkan rekap periodik.',
  },
  {
    badge: 'Evaluasi Strategis',
    title: 'Kepala Sekolah',
    desc: 'Memantau angka keterserapan lulusan lintas jurusan dan angkatan secara real-time untuk pengambilan keputusan mutu sekolah.',
  },
  {
    badge: 'Pembaruan Mandiri',
    title: 'Alumni & Lulusan',
    desc: 'Memperbarui status karir, tempat kerja, usaha mandiri, atau perguruan tinggi secara ringkas lewat tautan resmi sekolah.',
  },
] as const;

const HALFTONE_MODES: Array<{ value: HalftoneMode; label: string }> = [
  { value: 'mono', label: 'Mono' },
  { value: 'duotone', label: 'Duotone' },
  { value: 'color', label: 'Warna' },
];

export function TracerLandingPage({
  humanisPortalUrl,
  oidcConfigured = true,
}: {
  humanisPortalUrl: string;
  oidcConfigured?: boolean;
}) {
  const [redirecting, setRedirecting] = useState(false);
  const [halftoneMode, setHalftoneMode] = useState<HalftoneMode>('mono');

  const ssoHref = '/api/v1/auth/login?returnTo=%2F';

  return (
    <div className="tl-page">
      {/* Editorial Full-Width Topbar (Distinct from Humanis floating pill nav) */}
      <header className="tl-topbar">
        <div className="tl-container tl-topbar-inner">
          <a href="#beranda" className="tl-brand">
            <NavbarLogoSticker size={36} />
            <span className="tl-brand-copy">
              <span className="tl-brand-title">TRACER STUDY</span>
              <span className="tl-brand-sub">SMK Tiara Nusa One &middot; Alumni &amp; BK</span>
            </span>
          </a>

          <nav className="tl-links" aria-label="Navigasi Tracer Study">
            <a href="#fitur">Fitur</a>
            <a href="#alur">Alur</a>
            <a href="#peran">Peran</a>
            <a href={`${humanisPortalUrl}/modul`}>Portal SSO</a>
          </nav>

          {oidcConfigured ? (
            <a
              href={ssoHref}
              aria-busy={redirecting}
              onClick={() => setRedirecting(true)}
              className="tl-cta-btn"
            >
              {redirecting ? 'Mengarahkan...' : 'Masuk SSO'}
            </a>
          ) : (
            <a href={`${humanisPortalUrl}/masuk`} className="tl-cta-btn">
              Portal Humanis
            </a>
          )}
        </div>
      </header>

      <main id="beranda">
        {/* Hero Full-Bleed Background Stage with HalftoneReveal (No Border / No Card Frame) */}
        <section className="tl-hero-band" aria-label="Pengantar Tracer Study">
          <div className="tl-hero-bg">
            <HalftoneReveal
              src="/tracer-mascot.webp"
              alt="Duta Alumni SMK Tiara Nusa One"
              fit="contain"
              alignX={0.82}
              alignY={1}
              mode={halftoneMode}
              shape="dot"
              cellSize={6}
              angle={45}
              inkColor="#eef4ee"
              accentColor="#60a5fa"
              paperColor="#0c1310"
              contrast={1.12}
              revealRadius={180}
              softness={0.6}
              linger={1.4}
              wander
              clickBurst
              intro
            />
          </div>

          <div className="tl-hero-scrim" aria-hidden="true" />

          <div className="tl-container tl-hero">
            <div className="tl-hero-copy">
              <div className="tl-kicker-row">
                <span className="tl-kicker-pill">JEJAK ALUMNI</span>
                <span className="tl-kicker-meta">TJKT &amp; MPLB &middot; SMK TIARA NUSA ONE</span>
              </div>

              <BlurText
                text="Peta Karir Lulusan dalam Satu Arsip Terverifikasi"
                highlightWords={['Peta', 'Karir']}
                delayMs={60}
              />

              <p className="tl-lead">
                Sistem penelusuran alumni resmi SMK Tiara Nusa One. Menghubungkan kuesioner lulusan,
                verifikasi Tim Bimbingan &amp; Konseling, serta statistik keterserapan jurusan dalam
                satu akses SSO.
              </p>

              <div className="tl-hero-actions">
                {oidcConfigured ? (
                  <a
                    href={ssoHref}
                    aria-busy={redirecting}
                    onClick={() => setRedirecting(true)}
                    className="tl-cta-primary"
                  >
                    <span>
                      {redirecting ? 'Mengarahkan ke Humanis Insight...' : 'Masuk lewat SSO Humanis'}
                    </span>
                    <span aria-hidden="true">&rarr;</span>
                  </a>
                ) : null}
                <a href="#alur" className="tl-cta-outline">
                  Lihat Alur Pelacakan
                </a>
              </div>

              <div className="tl-metrics" aria-label="Ringkasan cakupan Tracer Study">
                <div className="tl-metric-item">
                  <span className="tl-metric-num">
                    <CountUp to={4} />
                  </span>
                  <span className="tl-metric-label">Jalur Kegiatan Alumni</span>
                </div>
                <div className="tl-metric-item">
                  <span className="tl-metric-num">
                    <CountUp to={2} />
                  </span>
                  <span className="tl-metric-label">Jurusan TJKT &amp; MPLB</span>
                </div>
                <div className="tl-metric-item">
                  <span className="tl-metric-num">
                    <CountUp to={100} suffix="%" />
                  </span>
                  <span className="tl-metric-label">Terverifikasi Tim BK</span>
                </div>
              </div>
            </div>
          </div>

          <div className="tl-floating-mode" role="group" aria-label="Mode cetak halftone">
            {HALFTONE_MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setHalftoneMode(m.value)}
                className={`tl-mode-btn${halftoneMode === m.value ? ' is-active' : ''}`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </section>

        {/* Section 01: Fitur Utama (Dark Editorial Bento) */}
        <section id="fitur" className="tl-section tl-section-dark" aria-labelledby="tl-fitur-heading">
          <div className="tl-container">
            <div className="tl-section-head">
              <span className="tl-section-tag">01 / FITUR UTAMA</span>
              <h2 id="tl-fitur-heading">Akurasi data lulusan dari kuesioner hingga laporan</h2>
              <p>
                Setiap respons alumni melalui proses validasi yang rapi agar sekolah memperoleh data
                keterserapan yang siap dijadikan dasar evaluasi kurikulum.
              </p>
            </div>

            <div className="tl-bento">
              {FEATURES.map((item, idx) => (
                <AnimatedContent key={item.title} delayMs={idx * 75}>
                  <SpotlightCard spotlightColor="rgba(96, 165, 250, 0.14)">
                    <div className="tl-card-top">
                      <span className="tl-card-code">{item.code}</span>
                      <span className="tl-card-badge">{item.badge}</span>
                    </div>
                    <h3 className="tl-card-title">{item.title}</h3>
                    <p className="tl-card-desc">{item.desc}</p>
                  </SpotlightCard>
                </AnimatedContent>
              ))}
            </div>
          </div>
        </section>

        {/* Section 02: Alur Pelacakan (Contrasting Alabaster Paper Editorial Band) */}
        <section id="alur" className="tl-section tl-section-paper" aria-labelledby="tl-alur-heading">
          <div className="tl-container">
            <div className="tl-section-head is-paper">
              <span className="tl-section-tag is-paper">02 / ALUR PELACAKAN</span>
              <h2 id="tl-alur-heading">Empat tahapan kerja yang ringkas dan terukur</h2>
            </div>

            <div className="tl-steps">
              {STEPS.map((step, idx) => (
                <AnimatedContent key={step.no} delayMs={idx * 70}>
                  <div className="tl-step-card">
                    <span className="tl-step-num">{step.no}</span>
                    <h3 className="tl-step-title">{step.title}</h3>
                    <p className="tl-step-desc">{step.desc}</p>
                  </div>
                </AnimatedContent>
              ))}
            </div>
          </div>
        </section>

        {/* Section 03: Peran Pengguna & CTA */}
        <section id="peran" className="tl-section tl-section-dark" aria-labelledby="tl-peran-heading">
          <div className="tl-container">
            <div className="tl-section-head">
              <span className="tl-section-tag">03 / HAK AKSES</span>
              <h2 id="tl-peran-heading">Satu identitas SSO untuk tiga peran utama</h2>
            </div>

            <div className="tl-roles">
              {ROLES.map((role, idx) => (
                <AnimatedContent key={role.title} delayMs={idx * 75}>
                  <SpotlightCard spotlightColor="rgba(52, 211, 153, 0.14)">
                    <span className="tl-card-badge">{role.badge}</span>
                    <h3 className="tl-card-title">{role.title}</h3>
                    <p className="tl-card-desc">{role.desc}</p>
                  </SpotlightCard>
                </AnimatedContent>
              ))}
            </div>

            <AnimatedContent>
              <div className="tl-cta-band" role="region" aria-label="Masuk ke Tracer Study">
                <div>
                  <span className="tl-cta-kicker">SINGLE SIGN-ON SEKOLAH</span>
                  <h2>Siap memantau dan memverifikasi data lulusan?</h2>
                  <p>
                    Masuk menggunakan akun resmi SMK Tiara Nusa One melalui gerbang SSO Humanis
                    Insight untuk membuka dasbor Tracer Study.
                  </p>
                </div>
                <a
                  href={oidcConfigured ? ssoHref : `${humanisPortalUrl}/masuk`}
                  onClick={() => oidcConfigured && setRedirecting(true)}
                  className="tl-cta-primary"
                >
                  <span>Masuk lewat SSO Humanis</span>
                  <span aria-hidden="true">&rarr;</span>
                </a>
              </div>
            </AnimatedContent>
          </div>
        </section>
      </main>

      <div className="tl-marquee-wrap">
        <EkosistemMarquee aktif="alumni" />
      </div>

      <footer className="tl-footer">
        <div className="tl-container tl-footer-inner">
          <div>
            <strong>Tracer Study</strong> &middot; SMK Tiara Nusa One &middot; Jl. Raya Sawangan No. 12, Depok
          </div>
          <div className="tl-footer-links">
            <a href={`${humanisPortalUrl}/modul`}>Portal Humanis Insight</a>
            <a href={oidcConfigured ? ssoHref : `${humanisPortalUrl}/masuk`}>Masuk SSO</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
