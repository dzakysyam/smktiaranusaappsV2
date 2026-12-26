import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { SecurityGuard } from "@/components/security-guard";
import { NavProgress } from '@/components/ui/nav-progress';
import { ThemeProvider } from '@/components/theme-toggle';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-plus-jakarta-sans',
});

export const metadata: Metadata = {
  title: {
    default: 'Tracer Study - SMK Tiara Nusa One',
    template: '%s - Tracer Study',
  },
  description:
    'Aplikasi operasional Tracer Study alumni SMK Tiara Nusa One yang terhubung dengan Humanis Insight.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning className={plusJakartaSans.variable}>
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
