import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MasukSso } from "@/components/masuk-sso";
import { readOidcConfig, safeReturnPath } from "@/lib/oidc";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Masuk" };

const PESAN: Record<string, string> = {
  sesi_sso_tidak_valid: "Sesi masuk kedaluwarsa atau tidak valid. Silakan ulangi.",
  penukaran_token_gagal: "Pertukaran kode dengan Humanis Insight gagal. Coba lagi.",
  idp_tidak_terjangkau: "Humanis Insight belum bisa dihubungi. Coba beberapa saat lagi.",
  verifikasi_token_gagal: "Tanda tangan token SSO tidak cocok. Hubungi admin.",
  jwks_gagal: "Kunci publik Humanis tidak bisa diambil. Coba lagi.",
  id_token_kosong: "Humanis tidak mengirim token identitas. Coba lagi.",
  oidc_belum_siap: "Konfigurasi SSO di server Presta belum lengkap.",
  tanpa_tugas: "Akun Anda belum diberi tugas di Presta. Minta Admin Presta menambahkan Anda.",
  access_denied: "Proses masuk dibatalkan.",
};

export default async function MasukPage({ searchParams }: { searchParams: Promise<{ returnTo?: string; error?: string; logout?: string }> }) {
  const sp = await searchParams;
  const returnTo = safeReturnPath(sp.returnTo ?? "/dasbor");
  if (await getSession()) redirect(returnTo === "/" ? "/dasbor" : returnTo);
  const galat = sp.error ? (PESAN[sp.error] ?? `Proses masuk gagal (${sp.error.slice(0, 40)}).`) : null;
  return (
    <MasukSso
      returnTo={returnTo}
      galat={galat}
      keluar={sp.logout === "1"}
      oidcSiap={Boolean(readOidcConfig())}
      humanisUrl={(process.env.NEXT_PUBLIC_HUMANIS_URL || "https://humanis-insight-smktn.vercel.app/modul").replace(/\/modul$/, "")}
    />
  );
}
