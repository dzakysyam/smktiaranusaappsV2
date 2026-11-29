"use client";

import { useEffect } from "react";
import { SchoolBuilding3D } from "./school-building-3d";

export function HomeMediaHero() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const header = document.querySelector<HTMLElement>(".site-header");
    if (!header) return;

    const onScroll = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 36);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      header.classList.remove("is-scrolled");
    };
  }, []);

  return (
    <section
      id="beranda"
      className="sentra-diorama-hero"
      data-snap-section
      aria-labelledby="hero-title"
    >
      <SchoolBuilding3D />

      <div className="home-container sentra-hero-pillars-wrap">
        <div className="hero-summary-strip sentra-hero-strip" aria-label="Tiga pekerjaan utama SENTRA">
          <div className="hero-pillar">
            <strong>Surat keluar</strong>
            <span>Draf, pengajuan, dan verifikasi terpisah</span>
          </div>
          <div className="hero-pillar">
            <strong>Laporan TU</strong>
            <span>Versi laporan dan catatan revisi</span>
          </div>
          <div className="hero-pillar">
            <strong>Keuangan siswa</strong>
            <span>Tagihan dan pembayaran terverifikasi</span>
          </div>
        </div>
      </div>
    </section>
  );
}
