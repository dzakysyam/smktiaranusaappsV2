import { safeReturn } from "@/lib/auth";
import { LoginExperience } from "./login-experience";

type Props = {
  searchParams: Promise<{
    returnTo?: string | string[];
    error?: string | string[];
  }>;
};

const DESTINATION_LABELS: Record<string, string> = {
  "/dashboard": "Beranda",
  "/surat": "Surat keluar",
  "/laporan": "Laporan pembiayaan",
  "/keuangan": "Loket pembayaran",
  "/murid": "Data murid",
  "/tunggakan": "Tunggakan",
  "/pengaturan": "Pengaturan",
  "/master": "Data master",
};

function humanizeSentraAuthError(code: string | null): string | null {
  if (!code) return null;
  if (code === "expired") {
    return "Waktu login SSO sudah habis sehingga Anda perlu memulai masuk ulang";
  }
  if (code === "denied") {
    return "Akun sekolah Anda belum memiliki peran Kepala Sekolah atau Tata Usaha";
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
  const humanisUrl = (process.env.NEXT_PUBLIC_HUMANIS_URL || process.env.OIDC_ISSUER || "https://humanis-insight-smktn.vercel.app").replace(/\/+$/, "");

  return (
    <main className="login-shell">
      <LoginExperience
        loginHref={loginHref}
        returnTo={target}
        destinationLabel={destinationLabel}
        oidcConfigured={oidcConfigured}
        showPreview={showPreview}
        errorNotice={errorNotice}
        humanisUrl={humanisUrl}
      />

      <p className="login-frame-footer">
        SENTRA · Tata Usaha SMK Tiara Nusa One
      </p>
    </main>
  );
}
