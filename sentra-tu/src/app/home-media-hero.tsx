"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";

const HERO_PILLARS = [
  {
    key: "surat",
    title: "Surat keluar",
    detail: "Draf dan verifikasi terpisah",
    href: "/masuk?returnTo=%2Fsurat",
  },
  {
    key: "laporan",
    title: "Laporan TU",
    detail: "Versi tersinkron ke Humanis",
    href: "/masuk?returnTo=%2Flaporan",
  },
  {
    key: "keuangan",
    title: "Keuangan siswa",
    detail: "Tagihan SPP dan SPMB terdata",
    href: "/masuk?returnTo=%2Fkeuangan",
  },
  {
    key: "sso",
    title: "Humanis SSO",
    detail: "Autentikasi terpusat sekolah",
    href: "/masuk",
  },
] as const;

function PillarIcon({ kind }: { kind: (typeof HERO_PILLARS)[number]["key"] }) {
  if (kind === "surat") {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5" />
        <path d="M9 13h6" />
        <path d="M9 17h4" />
      </svg>
    );
  }
  if (kind === "laporan") {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M8 15v-3" />
        <path d="M12 15V9" />
        <path d="M16 15v-5" />
      </svg>
    );
  }
  if (kind === "keuangan") {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="3" y="6" width="18" height="12" rx="2" />
        <path d="M3 10h18" />
        <path d="M7 14h4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 19a7 7 0 0 1 14 0" />
    </svg>
  );
}

export function HomeMediaHero() {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const header = document.querySelector<HTMLElement>(".site-header");
    const onScroll = () => {
      header?.classList.toggle("is-scrolled", window.scrollY > 36);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (motionQuery?.matches && videoRef.current) {
      videoRef.current.pause();
    }

    return () => {
      window.removeEventListener("scroll", onScroll);
      header?.classList.remove("is-scrolled");
    };
  }, []);

  return (
    <section
      id="beranda"
      className="remotiva-hero-section"
      data-snap-section
      aria-labelledby="hero-title"
    >
      <div className="remotiva-hero-banner">
        <div className="remotiva-video-backdrop" aria-hidden="true">
          <Image
            src="/media/sentra-hero-poster.jpg"
            alt=""
            fill
            sizes="100vw"
            priority
            className="remotiva-hero-poster"
          />
          <video
            ref={videoRef}
            className="remotiva-hero-video"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster="/media/sentra-hero-poster.jpg"
          >
            <source src="/media/sentra-hero.webm" type="video/webm" />
            <source src="/media/sentra-hero.mp4" type="video/mp4" />
          </video>
        </div>

        <div className="remotiva-hero-scrim" aria-hidden="true" />

        <div className="home-container remotiva-hero-inner">
          <div className="remotiva-hero-content">
            <span className="remotiva-hero-badge">Tata Usaha SMK Tiara Nusa One</span>

            <h1 id="hero-title" className="remotiva-hero-title">
              Administrasi Tata Usaha dalam Satu Ruang Kerja
            </h1>

            <p className="remotiva-hero-subtitle">
              Kelola persuratan, laporan Tata Usaha, dan keuangan siswa melalui satu sistem yang
              terintegrasi dengan Humanis Insight
            </p>

            <div className="remotiva-hero-actions">
              <Link className="button remotiva-cta-primary" href="/masuk">
                Masuk ke SENTRA
              </Link>
              <Link className="remotiva-cta-secondary" href="#layanan">
                Lihat Layanan
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="remotiva-summary-band">
        <div className="home-container">
          <div className="remotiva-summary-grid" aria-label="Ringkasan ruang kerja SENTRA">
            {HERO_PILLARS.map((item) => (
              <Link key={item.key} href={item.href} className="remotiva-summary-card">
                <span className="remotiva-summary-icon">
                  <PillarIcon kind={item.key} />
                </span>
                <span className="remotiva-summary-text">
                  <strong>{item.title}</strong>
                  <span>{item.detail}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
