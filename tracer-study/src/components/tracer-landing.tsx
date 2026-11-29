import Image from 'next/image';
import Link from 'next/link';
import {
  ACTIVITY_STATUS_LABELS,
  type MetricRatio,
  type TracerAggregateSummary,
} from '@/lib/tracer-domain';

function formatPercent(ratio: MetricRatio): string {
  if (ratio.percent === null) {
    return 'Belum tersedia';
  }
  return `${String(ratio.percent).replace('.', ',')}%`;
}

export function TracerLandingPage({
  summary,
  humanisPortalUrl,
}: {
  summary: TracerAggregateSummary;
  humanisPortalUrl: string;
}) {
  const ssoLoginUrl = `${humanisPortalUrl.replace(/\/+$/, '')}/api/v1/sso/tracer-study`;

  return (
    <div className="ts-landing">
      {/* Top Navbar */}
      <header className="ts-nav">
        <div className="ts-nav-inner">
          <Link href="/" className="ts-nav-brand">
            <span className="ts-nav-logo">
              <Image
                src="/logo-tiara-nusa.jpg"
                alt="Logo SMK Tiara Nusa"
                width={34}
                height={34}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            </span>
            <div>
              <p className="ts-nav-title">
                Tracer <span>Study</span>
              </p>
              <p className="ts-nav-sub">SMK Tiara Nusa One</p>
            </div>
          </Link>

          <nav className="ts-nav-links" aria-label="Navigasi beranda Tracer Study">
            <a href="#tentang">Tentang</a>
            <a href="#alur">Alur Alumni</a>
            <a href="#statistik">Statistik</a>
          </nav>

          <div className="row" style={{ gap: '0.5rem' }}>
            <Link href="/masuk" className="btn btn-secondary">
              Opsi Masuk
            </Link>
            <a href={ssoLoginUrl} className="btn btn-primary">
              Masuk via SSO Humanis
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="ts-landing-main">
        <section id="tentang" className="ts-hero">
          <div className="stack" style={{ gap: '1rem' }}>
            <div className="row" style={{ gap: '0.5rem' }}>
              <span className="badge badge-orange">PORTAL ALUMNI &amp; KARIER</span>
              <span className="badge badge-yellow">Mode Demo</span>
            </div>

            <h1 className="ts-hero-title">
              Pelacakan Jejak Lulusan &amp; Keterserapan Karier SMK Tiara Nusa One
            </h1>

            <p className="ts-hero-desc">
              Platform resmi Tracer Study yang terhubung langsung dengan{' '}
              <strong>SSO Humanis Insight</strong>. Alumni memperbarui status karier, Bimbingan
              Konseling memverifikasi data, dan Kepala Sekolah memantau keterserapan lulusan secara
              real-time.
            </p>

            <div className="row" style={{ gap: '0.75rem', marginTop: '0.25rem' }}>
              <a
                href={ssoLoginUrl}
                className="btn btn-primary"
                style={{ padding: '0.75rem 1.25rem', fontSize: '14px' }}
              >
                Masuk via SSO Humanis Insight
              </a>
              <Link
                href="/masuk"
                className="btn btn-secondary"
                style={{ padding: '0.75rem 1.15rem', fontSize: '14px' }}
              >
                Info SSO &amp; Mode Demo
              </Link>
            </div>

            <div className="ts-hero-note">
              Autentikasi diarahkan ke <strong>Humanis Insight</strong> (NIP/NISN). Hak akses
              (Siswa, BK, Kepala Sekolah) ditetapkan otomatis oleh server.
            </div>
          </div>

          {/* Right: Live Aggregate Snapshot Card */}
          <aside id="statistik" className="ts-snapshot" aria-label="Ringkasan statistik lulusan">
            <div className="ts-snapshot-head">
              <div>
                <p className="ts-snapshot-eyebrow">RINGKASAN AGREGAT REAL-TIME</p>
                <p className="ts-snapshot-title">Keterserapan Lulusan (Data Demo)</p>
              </div>
              <span className="ts-live-pill">Sinkron Humanis</span>
            </div>

            <div className="ts-snapshot-body">
              <div className="ts-snapshot-grid">
                <div className="ts-mini-stat">
                  <span>Total Alumni Terdaftar</span>
                  <strong className="tabular">{summary.totalGraduates}</strong>
                </div>
                <div className="ts-mini-stat">
                  <span>Tingkat Respons</span>
                  <strong className="tabular">{formatPercent(summary.responseRate)}</strong>
                </div>
                <div className="ts-mini-stat">
                  <span>Terverifikasi BK</span>
                  <strong className="tabular">{summary.verifiedCount}</strong>
                </div>
                <div className="ts-mini-stat">
                  <span>Selaras Jurusan</span>
                  <strong className="tabular">
                    {formatPercent(summary.relevanceDistribution.SESUAI)}
                  </strong>
                </div>
              </div>

              <div className="ts-snapshot-bars">
                {(['BEKERJA', 'KULIAH', 'WIRAUSAHA', 'KOMBINASI'] as const).map((status) => {
                  const metric = summary.activityDistribution[status];
                  const pct = metric.percent !== null ? Math.round(metric.percent) : 0;
                  return (
                    <div key={status} className="ts-bar-row">
                      <div className="row-between" style={{ fontSize: '12px' }}>
                        <span>{ACTIVITY_STATUS_LABELS[status]}</span>
                        <strong className="tabular">
                          {metric.count} ({formatPercent(metric)})
                        </strong>
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{
                            width: `${pct}%`,
                            background: status === 'BEKERJA' ? 'var(--orange)' : 'var(--navy)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </section>

        {/* 3-Step Flow */}
        <section id="alur" className="ts-steps-section">
          <div className="ts-section-head">
            <span className="badge badge-blue">ALUR PENGGUNAAN</span>
            <h2>Satu Akun SSO, Tiga Peran Terintegrasi</h2>
            <p className="muted">
              Dirancang khusus untuk kebutuhan alumni, konselor BK, dan pimpinan SMK Tiara Nusa One.
            </p>
          </div>

          <div className="ts-steps-grid">
            <article className="ts-step-card ts-accent-orange">
              <span className="ts-step-num">01</span>
              <h3>Siswa &amp; Alumni</h3>
              <p className="muted">
                Masuk lewat SSO Humanis Insight menggunakan NISN, lalu isi atau perbarui biodata
                pekerjaan, studi lanjut, maupun wirausaha Anda sendiri.
              </p>
            </article>

            <article className="ts-step-card ts-accent-green">
              <span className="ts-step-num">02</span>
              <h3>Bimbingan Konseling (BK)</h3>
              <p className="muted">
                Kelola daftar lulusan resmi, impor data angkatan, dan verifikasi setiap pembaruan
                status karier alumni pada halaman Sistem Verifikasi.
              </p>
            </article>

            <article className="ts-step-card ts-accent-navy">
              <span className="ts-step-num">03</span>
              <h3>Kepala Sekolah</h3>
              <p className="muted">
                Pantau statistik keterserapan lulusan dan status verifikasi dalam mode baca saja,
                serta lihat ringkasan real-time langsung di Dashboard Humanis Insight.
              </p>
            </article>
          </div>
        </section>
      </main>

      <footer className="ts-footer">
        <div className="ts-footer-inner">
          <p>Tracer Study &bull; SMK Tiara Nusa One &bull; Terintegrasi dengan Humanis Insight</p>
          <a href={humanisPortalUrl} className="ts-footer-link">
            Buka Portal Humanis Insight &rarr;
          </a>
        </div>
      </footer>
    </div>
  );
}
