"use client";

import { useEffect, useState } from "react";
import { FloatingDockNav } from "@/components/ui/floating-dock-navigation";
import { IkonDasbor, IkonKelas, IkonKembali, IkonQr, IkonSiswa } from "./ikon";

export function PrestaLandingDock({ ssoHref, ssoLabel }: { ssoHref: string; ssoLabel: string }) {
  const [activeHref, setActiveHref] = useState("#beranda");

  useEffect(() => {
    const sections = ["beranda", "modul", "alur", "pengguna"] as const;
    const syncHash = () => {
      const h = window.location.hash;
      if (sections.some((s) => `#${s}` === h)) setActiveHref(h);
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && (sections as readonly string[]).includes(entry.target.id)) {
            setActiveHref(`#${entry.target.id}`);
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
  }, []);

  return (
    <FloatingDockNav
      ariaLabel="Navigasi cepat PRESTA"
      items={[
        { label: "Beranda", href: "#beranda", icon: <IkonDasbor size={20} />, active: activeHref === "#beranda", onClick: () => setActiveHref("#beranda") },
        { label: "Modul", href: "#modul", icon: <IkonQr size={20} />, active: activeHref === "#modul", onClick: () => setActiveHref("#modul") },
        { label: "Alur", href: "#alur", icon: <IkonKelas size={20} />, active: activeHref === "#alur", onClick: () => setActiveHref("#alur") },
        { label: "Pengguna", href: "#pengguna", icon: <IkonSiswa size={20} />, active: activeHref === "#pengguna", onClick: () => setActiveHref("#pengguna") },
        { label: ssoLabel, href: ssoHref, icon: <IkonKembali size={20} /> },
      ]}
    />
  );
}
