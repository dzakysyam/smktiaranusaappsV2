import Link from "next/link";
import { safeReturn } from "@/lib/auth";
import { LoginExperience } from "./login-experience";

type Props = {
  searchParams: Promise<{
    returnTo?: string | string[];
    error?: string | string[];
  }>;
};

const DESTINATION_LABELS: Record<string, string> = {
  "/dashboard": "Ringkasan TU",
  "/surat": "Surat keluar",
  "/laporan": "Laporan TU",
  "/keuangan": "Keuangan siswa",
};

function humanizeSentraAuthError(code: string | null): string | null {
  if (!code) return null;
  if (code === "expired") {
    return "Waktu login SSO sudah habis sehingga Anda perlu memulai masuk ulang";
  }
  if (code === "denied") {
    return "Akun sekolah Anda belum memiliki peran petugas atau pemeriksa Tata Usaha";
  }
  if (code === "unavailable") {
    return "Layanan SSO sekolah belum tersambung atau sedang dalam konfigurasi";
  }
  return "Autentikasi SSO belum berhasil sehingga silakan ulangi beberapa saat lagi";
}

export default async function Masuk({ searchParams }: Props) {
  const params = await searchParams;
  const target = safeReturn(typeof params.returnTo === "string" ? params.returnTo : null);
  const errorCode = typeof params.error === "string" ? params.error : null;
  const loginHref = `/api/auth/login?returnTo=${encodeURIComponent(target)}`;
  const destinationLabel = DESTINATION_LABELS[target] ?? "Ruang kerja TU";
  const oidcConfigured = Boolean(
    process.env.OIDC_ISSUER && process.env.OIDC_CLIENT_ID && process.env.SESSION_KEY,
  );
  const showPreview = process.env.NODE_ENV === "development";
  const errorNotice = humanizeSentraAuthError(errorCode);

  return (
    <div className="login-shell">
      <div className="login-frame">
        <nav className="login-frame-nav" aria-label="Navigasi halaman masuk">
          <Link href="/">Beranda</Link>
          <Link href="/#layanan">Layanan</Link>
          <Link href="/masuk" aria-current="page">
            Masuk
          </Link>
          <Link href="/#alur">Alur kerja</Link>
        </nav>

        <LoginExperience
          loginHref={loginHref}
          destinationLabel={destinationLabel}
          oidcConfigured={oidcConfigured}
          showPreview={showPreview}
          errorNotice={errorNotice}
        />
      </div>

      <p className="login-frame-footer">
        <strong>SENTRA</strong> · Tata Usaha SMK Tiara Nusa One
      </p>
    </div>
  );
}
