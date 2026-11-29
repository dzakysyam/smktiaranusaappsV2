import Link from "next/link";
import Image from "next/image";
import { safeReturn } from "@/lib/auth";
import { MotionCard } from "@/app/motion-system";

type Props = { searchParams: Promise<{ returnTo?: string | string[] }> };

export default async function Masuk({ searchParams }: Props) {
  const params = await searchParams;
  const target = safeReturn(typeof params.returnTo === "string" ? params.returnTo : null);
  const loginHref = `/api/auth/login?returnTo=${encodeURIComponent(target)}`;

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

        <div className="login-frame-body">
          <section className="login-intro" aria-labelledby="login-title">
            <div className="login-logo-wrap">
              <Image
                src="/branding/sentra-logo.png"
                alt="SENTRA, Sistem Tata Usaha SMK Tiara Nusa One"
                width={265}
                height={87}
                priority
              />
            </div>
            <h1 id="login-title">Masuk lewat SSO sekolah</h1>
            <p>
              SENTRA dipakai petugas Tata Usaha SMK Tiara Nusa One untuk mengurus surat keluar,
              laporan, dan keuangan siswa melalui penyedia identitas resmi sekolah
            </p>
          </section>

          <MotionCard className="login-card" index={0} animateEntrance>
            <div className="login-card-head">
              <span className="login-card-sub">SMK Tiara Nusa One</span>
              <h2 id="login-card-title">Masuk ke SENTRA</h2>
              <p>Gunakan akun sekolah melalui layanan identitas resmi</p>
            </div>

            <div className="login-guide">
              <div className="login-guide-copy">
                <strong>Humanis Insight (rencana SSO)</strong>
                <span>
                  Pengalihan belum aktif sampai OIDC sekolah dikonfigurasi dan akun sekolah hanya
                  dimasukkan di halaman penyedia identitas
                </span>
              </div>
            </div>

            <ul className="login-points" aria-label="Ketentuan masuk aman">
              <li>Autentikasi memakai standar OIDC Authorization Code dan PKCE</li>
              <li>Halaman SENTRA tidak meminta atau menyimpan kata sandi pengguna</li>
              <li>Izin akses petugas dan pemeriksa TU diperiksa ulang di server</li>
            </ul>

            <a className="button login-submit" href={loginHref}>
              Lanjutkan lewat SSO
            </a>

            <p className="login-note">
              Hanya untuk petugas yang berizin dan tombol menampilkan pemberitahuan tanpa meminta
              kata sandi jika SSO belum siap
            </p>

            {process.env.NODE_ENV === "development" && (
              <div className="login-preview-box">
                <Link href="/preview/dashboard">PREVIEW / DATA DEMO</Link> · Lihat tampilan
                dashboard lokal tanpa login dengan formulir nonaktif
              </div>
            )}

            <div className="login-card-foot">
              <Link className="text-link" href="/">
                Kembali ke beranda
              </Link>
            </div>
          </MotionCard>
        </div>
      </div>

      <p className="login-frame-footer">
        <strong>SENTRA</strong> · Tata Usaha SMK Tiara Nusa One
      </p>
    </div>
  );
}
