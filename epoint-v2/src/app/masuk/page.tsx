import { EkosistemMarquee } from "@/components/ekosistem-marquee";
import Link from "next/link";
import { redirect } from "next/navigation";
import { readOidcConfig, safeReturnPath } from "@/lib/oidc";
import { getSession } from "@/lib/session";

const ERROR_MESSAGES: Record<string, string> = {
  sesi_sso_tidak_valid: "Sesi autentikasi SSO kedaluwarsa atau tidak valid. Silakan ulangi proses masuk.",
  penukaran_token_gagal: "Pertukaran kode autentikasi dengan Humanis Insight gagal.",
  idp_tidak_terjangkau: "Penyedia identitas Humanis Insight belum aktif atau tidak terjangkau.",
  verifikasi_token_gagal: "Verifikasi tanda tangan token SSO gagal.",
  oidc_belum_siap: "Konfigurasi OIDC Humanis Insight belum lengkap pada lingkungan ini.",
};

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string; error?: string; logout?: string }>;
}) {
  const session = await getSession();
  const params = await searchParams;
  const returnTo = safeReturnPath(params.returnTo);

  if (session) {
    redirect(returnTo);
  }

  const oidc = readOidcConfig();
  const errorText = params.error
    ? ERROR_MESSAGES[params.error] || `Autentikasi gagal (${params.error}).`
    : null;

  return (
    <>
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-heading">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-tiara-nusa.jpg"
          alt="Logo SMK Tiara Nusa One"
          width={68}
          height={68}
          className="login-logo"
        />
        <p className="login-kicker">SMK Tiara Nusa One · Kedisiplinan &amp; Prestasi</p>
        <h1 id="login-heading">Masuk ke E-Point</h1>
        <p className="login-desc">
          Akses aplikasi poin kedisiplinan dan prestasi siswa menggunakan akun terpusat Humanis Insight.
        </p>

        {errorText && (
          <div className="login-alert" role="alert">
            {errorText}
          </div>
        )}

        {params.logout === "1" && (
          <div className="login-info" role="status">
            Sesi E-Point Anda telah diakhiri dengan aman.
          </div>
        )}

        {oidc ? (
          <a
            href={`/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`}
            className="btn-primary login-submit-full"
          >
            Masuk lewat Humanis SSO &rarr;
          </a>
        ) : (
          <div className="login-alert" role="alert">
            Konfigurasi <code>OIDC_ISSUER</code> dan <code>OIDC_CLIENT_ID</code> belum diatur.
          </div>
        )}

        <a
          href={process.env.NEXT_PUBLIC_HUMANIS_URL || "https://humanis-insight-smktn.vercel.app/modul"}
          className="login-footer-link"
        >
          Kembali ke Portal Humanis Insight
        </a>

        <Link href="/" className="card-sub">
          Kembali ke beranda
        </Link>
      </section>
    </main>
    <EkosistemMarquee aktif="epoint" />
    </>
  );
}
