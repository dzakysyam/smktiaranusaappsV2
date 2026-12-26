import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { SecurityGuard } from "@/components/security-guard";
import { ToastHost } from "@/components/ui";
import { NavProgress } from "@/components/ui/nav-progress";
import { ThemeProvider } from "@/components/theme-toggle";
import "./presta.css";
import "./profil.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--font-display", display: "swap" });
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: { default: "PRESTA | Presensi QR SMK Tiara Nusa One", template: "%s | PRESTA" },
  description: "Presensi QR SMK Tiara Nusa One: pindai cepat, pantau langsung, terintegrasi Humanis Insight.",
  icons: { icon: "/logo-tiara-nusa-sticker.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#1d4ed8", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning className={`${jakarta.variable} ${inter.variable}`}>
      <head>
        <link rel="preconnect" href="https://humanis-insight-smktn.vercel.app" />
      </head>
      <body>
        <SecurityGuard />
        <ThemeProvider>
        <NavProgress />
        <ToastHost>{children}</ToastHost>
        </ThemeProvider>
      </body>
    </html>
  );
}
