"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavbarLogoSticker } from "@/components/sticker-peel";
import { SentraHeaderNav } from "@/components/landing/SentraHeaderNav";

const PUBLIC_PATHS = new Set(["/", "/masuk"]);

export function SiteHeaderChrome() {
  const pathname = usePathname() || "/";
  if (!PUBLIC_PATHS.has(pathname)) return null;

  return (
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
        <SentraHeaderNav />
      </div>
    </header>
  );
}

export function SiteFooterChrome() {
  const pathname = usePathname() || "/";
  if (!PUBLIC_PATHS.has(pathname)) return null;

  return (
    <footer className="site-footer">
      <span>
        <strong>SENTRA</strong> · Tata Usaha SMK Tiara Nusa One
      </span>
      <span>Data operasional tersimpan di aplikasi sekolah</span>
    </footer>
  );
}
