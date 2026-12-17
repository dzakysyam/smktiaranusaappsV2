import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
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
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={instrumentSans.variable}>
      <body>{children}</body>
    </html>
  );
}
