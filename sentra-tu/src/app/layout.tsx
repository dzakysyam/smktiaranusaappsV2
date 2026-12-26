import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { SecurityGuard } from "@/components/security-guard";
import { SmoothScrollProvider } from "./motion-system";
import { SiteFooterChrome, SiteHeaderChrome } from "@/components/site-chrome";
import { NavProgress } from "@/components/ui/nav-progress";
import { ThemeProvider } from "@/components/theme-toggle";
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
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning className={`${plusJakarta.variable} ${inter.variable}`}>
      <head>
        <link rel="preconnect" href="https://humanis-insight-smktn.vercel.app" />
      </head>
      <body>
        <SecurityGuard />
        <ThemeProvider>
        <NavProgress />
        <SmoothScrollProvider>
          <a className="skip-link" href="#konten">
            Lewati navigasi
          </a>
          <SiteHeaderChrome />
          <main id="konten">{children}</main>
          <SiteFooterChrome />
        </SmoothScrollProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
