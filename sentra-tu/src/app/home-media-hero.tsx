"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { HeroParallaxLayer } from "./motion-system";

type ConnectionLike = { saveData?: boolean };

function subscribeStaticPreference(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getStaticPreferenceSnapshot() {
  if (typeof window === "undefined") return false;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const conn = (navigator as Navigator & { connection?: ConnectionLike }).connection;
  return reduced || Boolean(conn?.saveData);
}

export function HomeMediaHero() {
  const preferStatic = useSyncExternalStore(
    subscribeStaticPreference,
    getStaticPreferenceSnapshot,
    () => false,
  );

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
      className="media-hero"
      data-snap-section
      aria-labelledby="hero-title"
    >
      <HeroParallaxLayer className="media-hero-backdrop">
        {preferStatic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/media/sentra-hero-poster.jpg"
            alt="Gedung SMK Tiara Nusa One"
            width={1440}
            height={810}
            className="media-hero-asset"
          />
        ) : (
          <video
            className="media-hero-asset"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster="/media/sentra-hero-poster.jpg"
            width={1440}
            height={810}
            aria-label="Cuplikan lingkungan gedung SMK Tiara Nusa One"
          >
            <source src="/media/sentra-hero.webm" type="video/webm" />
            <source src="/media/sentra-hero.mp4" type="video/mp4" />
          </video>
        )}
      </HeroParallaxLayer>

      <div className="media-hero-scrim" aria-hidden="true" />

      <div className="media-hero-inner">
        <div className="media-hero-copy">
          <p className="hero-identity">Tata Usaha SMK Tiara Nusa One</p>
          <h1 id="hero-title">Administrasi Tata Usaha dalam satu ruang kerja</h1>
          <p className="media-hero-lead">
            Kelola surat keluar, laporan TU, dan keuangan siswa langsung dari aplikasi bidang
          </p>
          <div className="hero-actions">
            <Link className="button hero-primary-cta" href="/masuk">
              Masuk ke SENTRA
            </Link>
            <Link className="hero-secondary-link" href="#layanan">
              Lihat layanan
            </Link>
          </div>
        </div>

        <div className="hero-summary-strip" aria-label="Tiga pekerjaan utama SENTRA">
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
