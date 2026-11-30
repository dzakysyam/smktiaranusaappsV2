"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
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
      className="sentra-split-hero"
      data-snap-section
      aria-labelledby="hero-title"
    >
      <div className="home-container sentra-hero-container">
        <div className="sentra-hero-grid">
          <div className="sentra-hero-copy">
            <div className="sentra-hero-brand">
              <Image
                src="/branding/sentra-logo.png"
                alt="Logo resmi SENTRA Tata Usaha SMK Tiara Nusa One"
                width={152}
                height={50}
                priority
                className="sentra-hero-logo"
              />
              <span className="sentra-hero-eyebrow">Tata Usaha SMK Tiara Nusa One</span>
            </div>

            <h1 id="hero-title" className="sentra-hero-title">
              <span>Administrasi Tata Usaha</span>{" "}
              <span className="sentra-hero-title-accent">dalam satu ruang kerja</span>
            </h1>

            <p className="sentra-hero-desc">
              Kelola surat keluar, laporan TU, dan keuangan siswa secara tertata dengan autentikasi
              terpusat Humanis Insight
            </p>

            <div className="sentra-hero-actions">
              <Link className="button sentra-hero-primary" href="/masuk">
                Masuk
              </Link>
              <Link className="button button-secondary sentra-hero-secondary" href="#layanan">
                Lihat Layanan
              </Link>
            </div>
          </div>

          <div className="sentra-hero-visual">
            <div className="sentra-hero-stage-card">
              <SchoolBuilding3D />
            </div>
          </div>
        </div>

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
