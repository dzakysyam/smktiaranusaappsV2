"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartBar, CreditCard, FileText, FlowArrow } from "@/app/icons";
import { NavbarLogoSticker } from "@/components/sticker-peel";
import { SentraHeaderNav } from "@/components/landing/SentraHeaderNav";
import { FloatingDockNav } from "@/components/ui/floating-dock-navigation";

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
  const [activeHref, setActiveHref] = useState("/#beranda");

  useEffect(() => {
    if (pathname !== "/") return;
    const sections = ["beranda", "perjalanan", "ringkasan-akhir"] as const;
    const syncHash = () => {
      const h = window.location.hash.replace(/^#/, "");
      if ((sections as readonly string[]).includes(h)) setActiveHref(`/#${h}`);
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && (sections as readonly string[]).includes(entry.target.id)) {
            setActiveHref(`/#${entry.target.id}`);
          }
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: 0 },
    );
    for (const id of sections) {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    }
    return () => {
      obs.disconnect();
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, [pathname]);

  if (!PUBLIC_PATHS.has(pathname)) return null;

  return (
    <>
      <footer className="site-footer">
        <span>
          <strong>SENTRA</strong> · Tata Usaha SMK Tiara Nusa One
        </span>
        <span>Data operasional tersimpan di aplikasi sekolah</span>
      </footer>
      {pathname === "/" ? (
        <FloatingDockNav
          ariaLabel="Navigasi cepat SENTRA"
          items={[
            { label: "Beranda", href: "/#beranda", icon: <ChartBar size={20} aria-hidden="true" />, active: activeHref === "/#beranda", onClick: () => setActiveHref("/#beranda") },
            { label: "Alur kerja", href: "/#perjalanan", icon: <FlowArrow size={20} aria-hidden="true" />, active: activeHref === "/#perjalanan", onClick: () => setActiveHref("/#perjalanan") },
            { label: "Ringkasan", href: "/#ringkasan-akhir", icon: <FileText size={20} aria-hidden="true" />, active: activeHref === "/#ringkasan-akhir", onClick: () => setActiveHref("/#ringkasan-akhir") },
            { label: "Masuk SSO", href: "/masuk", icon: <CreditCard size={20} aria-hidden="true" /> },
          ]}
        />
      ) : null}
    </>
  );
}
