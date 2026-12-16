import type { Metadata } from "next";
import Link from "next/link";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { SmoothScrollProvider } from "./motion-system";
import { NavbarLogoSticker } from "@/components/sticker-peel";
import { NavProgress } from "@/components/ui/nav-progress";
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
      <head>
        <link rel="preconnect" href="https://humanis-insight-smktn.vercel.app" />
      </head>
      <body>
        <NavProgress />
        <SmoothScrollProvider>
          <a className="skip-link" href="#konten">
            Lewati navigasi
          </a>
          <header className="site-header">
            <div className="header-inner">
              <Link
                className="brand"
                href="/"
                aria-label="SENTRA, kembali ke beranda"
                style={{ display: "inline-flex", alignItems: "center", gap: "10px", textDecoration: "none" }}
              >
                <NavbarLogoSticker size={42} />
                <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
                  <span style={{ fontSize: "1.05rem", fontWeight: 800, letterSpacing: "-0.02em", color: "#123568" }}>
                    SENTRA
                  </span>
                  <span style={{ fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: "#434b59" }}>
                    Sistem Tata Usaha
                  </span>
                  <span style={{ fontSize: "0.62rem", fontWeight: 600, color: "#8c6d46" }}>
                    SMK Tiara Nusa One
                  </span>
                </span>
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
              Data operasional tersimpan di aplikasi sekolah
            </span>
          </footer>
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
