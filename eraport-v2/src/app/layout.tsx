import type { Metadata, Viewport } from "next";
import { Instrument_Sans } from "next/font/google";
import "./globals.css";
import "./profil.css";

const instrument = Instrument_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-instrument", display: "swap" });

export const metadata: Metadata = {
  title: "eRapor | SMK Tiara Nusa One",
  description: "Nilai, rapor, klasemen, kalender akademik, dan tindak lanjut akademik SMK Tiara Nusa One. Masuk melalui Humanis Insight.",
  robots: { index: false, follow: false },
  icons: { icon: "/logo-tiara-nusa.jpg" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={instrument.variable}>
      <body>{children}</body>
    </html>
  );
}
