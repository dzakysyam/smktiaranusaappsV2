import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { TracerLoginGate } from '@/components/tracer-dashboard';
import { getCurrentActor } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function MasukTracerPage({
  searchParams,
}: {
  searchParams?: Promise<{ error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (actor) {
    redirect('/');
  }

  const params = searchParams ? await searchParams : {};
  const hasSsoError = params.error === 'sso_invalid';
  const hasForbiddenError = params.error === 'sso_forbidden';
  const humanisPortalUrl = (process.env.HUMANIS_API_URL?.trim() || 'http://localhost:3000').replace(
    /\/+$/,
    '',
  );
  const ssoRedirectUrl = '/api/v1/auth/login';

  return (
    <main className="narrow stack" style={{ paddingTop: '2.5rem' }}>
      <div className="row-between">
        <Link href="/" className="ts-nav-brand">
          <span className="ts-nav-logo">
            <Image
              src="/logo-tiara-nusa.jpg"
              alt="Logo SMK Tiara Nusa"
              width={32}
              height={32}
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

        <Link href="/" className="btn btn-secondary">
          &larr; Kembali ke Beranda
        </Link>
      </div>

      <section className="card stack ts-accent-navy" style={{ borderTopWidth: '4px' }}>
        <div>
          <span className="badge badge-orange">AUTENTIKASI SSO TERPADU</span>
          <h1 style={{ marginTop: '0.55rem', fontSize: '1.55rem' }}>
            Masuk ke Tracer Study via Humanis Insight
          </h1>
          <p className="muted" style={{ marginTop: '0.4rem' }}>
            Untuk menjaga satu identitas resmi sekolah, proses login diarahkan ke{' '}
            <strong>Humanis Insight</strong>. Setelah masuk di Humanis Insight, Anda akan otomatis
            dikembalikan ke Tracer Study sesuai role (Siswa, BK, atau Kepala Sekolah).
          </p>
        </div>

        {hasSsoError ? (
          <div className="alert-error">
            Sesi autentikasi OIDC tidak valid atau kedaluwarsa. Silakan klik tombol masuk di bawah
            untuk mengulangi autentikasi melalui Humanis Insight.
          </div>
        ) : null}

        {hasForbiddenError ? (
          <div className="alert-error">
            Role akun Anda pada Humanis Insight tidak memiliki izin akses ke Tracer Study (hanya
            BK, Kepala Sekolah, Admin, atau Siswa).
          </div>
        ) : null}

        <a
          href={ssoRedirectUrl}
          className="btn btn-primary"
          style={{ padding: '0.85rem 1.15rem', fontSize: '14px', width: '100%' }}
        >
          Lanjutkan Login di Humanis Insight &rarr;
        </a>

        <div className="ts-hero-note">
          Belum punya akun atau lupa kata sandi? Hubungi Admin / Tata Usaha melalui halaman masuk{' '}
          <a href={`${humanisPortalUrl}/masuk`} style={{ color: 'var(--navy)', fontWeight: 600 }}>
            Humanis Insight
          </a>
          .
        </div>
      </section>

      {process.env.NODE_ENV !== 'production' ? (
        <details className="card">
          <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '13px', color: 'var(--navy)' }}>
            Opsi Pengujian Lokal (Mode Demo Tanpa Redirect)
          </summary>
          <div style={{ marginTop: '1rem' }}>
            <TracerLoginGate humanisPortalUrl={humanisPortalUrl} embedded />
          </div>
        </details>
      ) : null}
    </main>
  );
}
