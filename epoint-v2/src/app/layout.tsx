import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { SecurityGuard } from "@/components/security-guard";
import { NavProgress } from "@/components/ui/nav-progress";
import { ThemeProvider } from "@/components/theme-toggle";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "E-Point | Kedisiplinan & Prestasi SMK Tiara Nusa One",
  description: "Sistem pemantauan poin kedisiplinan dan prestasi siswa SMK Tiara Nusa One",
  icons: { icon: "/logo-tiara-nusa-sticker.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning className={`${plusJakarta.variable} ${inter.variable}`}>
      <head>
        <link rel="preconnect" href="https://humanis-insight-smktn.vercel.app" />
      </head>
      <body>
        <SecurityGuard />
        <ThemeProvider>
        <NavProgress />
        {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
