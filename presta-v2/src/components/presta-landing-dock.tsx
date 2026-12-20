"use client";

import { useState } from "react";
import { FloatingDockNav } from "@/components/ui/floating-dock-navigation";
import { IkonDasbor, IkonKelas, IkonKembali, IkonQr, IkonSiswa } from "./ikon";

export function PrestaLandingDock({ ssoHref, ssoLabel }: { ssoHref: string; ssoLabel: string }) {
  const [activeHref, setActiveHref] = useState("#beranda");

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
