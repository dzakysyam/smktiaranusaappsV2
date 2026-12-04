import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { SmoothScrollProvider } from "./motion-system";
import "./style.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-jakarta",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "SENTRA | Tata Usaha SMK Tiara Nusa One",
  description: "Ruang kerja Tata Usaha SMK Tiara Nusa One",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${inter.variable}`}>
      <body>
        <SmoothScrollProvider>
          <a className="skip-link" href="#konten">
            Lewati navigasi
          </a>
          <header className="site-header">
            <div className="header-inner">
              <Link className="brand" href="/" aria-label="SENTRA, kembali ke beranda">
                <Image
                  src="/branding/sentra-logo.png"
                  alt="SENTRA, Sistem Tata Usaha SMK Tiara Nusa One"
                  width={137}
                  height={45}
                  priority
                />
              </Link>
              <nav className="header-nav" aria-label="Navigasi utama">
                <Link href="/#perjalanan" className="header-nav-link">
                  Alur kerja
                </Link>
                <Link href="/#ringkasan-akhir" className="header-nav-link">
                  Ringkasan
                </Link>
                <Link href="/masuk" className="header-login">
                  Masuk ke SENTRA
                </Link>
              </nav>
            </div>
          </header>
          <main id="konten">{children}</main>
          <footer className="site-footer">
            <span>
              <strong>SENTRA</strong> · Tata Usaha SMK Tiara Nusa One
            </span>
            <span>
              Data operasional tersimpan di aplikasi sekolah · Referensi robot 3D: Robotz oleh ThreeDee
            </span>
          </footer>
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
