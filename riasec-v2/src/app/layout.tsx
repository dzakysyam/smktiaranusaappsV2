import type { Metadata, Viewport } from "next";
import { Instrument_Sans } from "next/font/google";
import { SecurityGuard } from "@/components/security-guard";
import "./globals.css";
import "./fernly-dashboard.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RIASEC | SMK Tiara Nusa One",
  description:
    "Asesmen minat, bakat, dan pemetaan karier RIASEC siswa SMK Tiara Nusa One terintegrasi SSO Humanis Insight.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={instrumentSans.variable}>
      <body>
        <SecurityGuard />
        {children}
      </body>
    </html>
  );
}
