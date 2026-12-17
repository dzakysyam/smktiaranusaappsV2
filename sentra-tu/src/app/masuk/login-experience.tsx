"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { NavbarLogoSticker } from "@/components/sticker-peel";
import GooeyNav from "@/components/bits/gooey-nav";

const SentraRobot = dynamic(
  () => import("@/components/robot/SentraRobot").then(m => m.SentraRobot),
  { ssr: false, loading: () => <div style={{ width: 152, height: 170 }} aria-hidden="true" /> },
);

type LoginExperienceProps = {
  loginHref: string;
  returnTo: string;
  destinationLabel: string;
  oidcConfigured: boolean;
  showPreview: boolean;
  errorNotice: string | null;
  humanisUrl: string;
};

export function LoginExperience({
  loginHref,
  returnTo,
  destinationLabel,
  oidcConfigured,
  showPreview,
  errorNotice,
  humanisUrl,
}: LoginExperienceProps) {
  const [redirectingSso, setRedirectingSso] = useState(false);
  const [ctaHovered, setCtaHovered] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const formError = errorNotice;

  const loginNavItems = [
    { label: "Beranda", href: "/" },
    { label: "Alur kerja", href: "/#perjalanan" },
    { label: "Masuk", href: "/masuk" },
    { label: "Ringkasan", href: "/#ringkasan-akhir" },
    { label: "Humanis", href: humanisUrl, target: "_blank" as const },
  ];

  return (
    <div className="srikandi-shell">
      <div className="srikandi-panel">
        <div className="srikandi-top-nav" style={{ display: "flex", justifyContent: "center", paddingBlock: "12px", position: "relative" }}>
          <div className="sentra-desktop-nav">
            <GooeyNav
              items={loginNavItems}
              initialActiveIndex={2}
              theme="light"
              color="#123568"
              activeTextColor="#fffdf8"
              size="sm"
              frame
              particleCount={15}
              spread={56}
              animationTime={600}
              timeVariance={300}
              gooeyness={0.5}
              wobble={0.5}
              hoverEffect
            />
          </div>
          <div className="sentra-login-mobile-bar">
            <span style={{ fontSize: "0.9rem", fontWeight: 800, color: "#123568" }}>SENTRA · SMK Tiara Nusa One</span>
            <button
              type="button"
              className="sentra-mobile-hamburger"
              aria-label={mobileNavOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(v => !v)}
            >
              {mobileNavOpen ? (
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
          {mobileNavOpen ? (
            <nav className="sentra-mobile-dropdown" aria-label="Navigasi SENTRA">
              {loginNavItems.map(item =>
                item.target ? (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sentra-mobile-link"
                    onClick={() => setMobileNavOpen(false)}
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={item.href === "/masuk" ? "sentra-mobile-link is-cta" : "sentra-mobile-link"}
                    onClick={() => setMobileNavOpen(false)}
                  >
                    {item.label}
                  </Link>
                ),
              )}
            </nav>
          ) : null}
        </div>

        <div className="srikandi-split-body">
          <section className="srikandi-brand-col" aria-label="Identitas SENTRA" style={{ gap: "14px" }}>
            <div
              className="srikandi-logo-wrap"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "12px",
                marginBottom: "4px",
              }}
            >
              <NavbarLogoSticker size={48} />
              <div style={{ display: "flex", flexDirection: "column", textAlign: "left", lineHeight: 1.15 }}>
                <span style={{ fontSize: "1.3rem", fontWeight: 800, letterSpacing: "-0.02em", color: "#123568" }}>
                  SENTRA
                </span>
                <span style={{ fontSize: "0.72rem", fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: "#434b59" }}>
                  Sistem Tata Usaha
                </span>
                <span style={{ fontSize: "0.66rem", fontWeight: 600, color: "#8c6d46" }}>
                  SMK Tiara Nusa One
                </span>
              </div>
            </div>

            <div style={{ width: "100%", display: "flex", justifyContent: "center", paddingBlock: "4px" }}>
              <SentraRobot
                expression={formError ? "shrug" : "idle"}
                size="md"
                enable3D
                interactive
                pointAtCta={ctaHovered}
                greetingText="Masuk ke SENTRA lewat SSO Humanis, ya"
                className="login-robot-guide"
              />
            </div>

            <h1 id="login-title">SENTRA</h1>
            <p className="srikandi-brand-subtitle">Sistem Tata Usaha SMK Tiara Nusa One</p>
            <p className="srikandi-brand-desc">
              Ruang kerja terpadu surat keluar dinas, pencatatan tagihan siswa, dan pelaporan
              bidang dengan hak akses terkontrol Humanis Insight
            </p>

            <div className="srikandi-status-meta">
              <span className={`srikandi-status-badge${oidcConfigured ? " is-sso-live" : ""}`}>
                <span
                  aria-hidden="true"
                  className={`login-live-dot ${oidcConfigured ? "is-ready" : "is-pending"}`}
                />
                {oidcConfigured
                  ? `Humanis SSO aktif · Tujuan: ${destinationLabel}`
                  : "Humanis Insight (rencana SSO) · Menunggu konfigurasi server"}
              </span>
            </div>
          </section>

          <section className="srikandi-form-col" aria-labelledby="form-heading">
            <div className="srikandi-card">
              <div className="srikandi-card-head">
                <span className="srikandi-school-tag">SMK Tiara Nusa One</span>
                <h2 id="form-heading">Masuk ke akun</h2>
              </div>

              {formError ? (
                <div role="alert" aria-live="polite" className="login-alert">
                  <strong>Masuk belum berhasil</strong>
                  <span>{formError}</span>
                </div>
              ) : null}

              {!oidcConfigured ? (
                <div className="login-config-note">
                  <strong>Humanis Insight (rencana SSO)</strong>
                  <span>Pengalihan belum aktif sampai OIDC sekolah dikonfigurasi</span>
                </div>
              ) : null}

              <p className="login-sso-only">
                Masuk langsung dengan nama pengguna dan kata sandi di website ini sudah dinonaktifkan.
                Semua akun sekolah masuk lewat SSO Humanis, lalu diarahkan kembali ke SENTRA
              </p>

              <a
                className="srikandi-sso-btn srikandi-sso-primary"
                href={loginHref}
                aria-disabled={oidcConfigured ? undefined : true}
                tabIndex={oidcConfigured ? undefined : -1}
                aria-busy={redirectingSso}
                onClick={e => (oidcConfigured ? setRedirectingSso(true) : e.preventDefault())}
                onMouseEnter={() => setCtaHovered(true)}
                onMouseLeave={() => setCtaHovered(false)}
                onFocus={() => setCtaHovered(true)}
                onBlur={() => setCtaHovered(false)}
              >
                <span>
                  {redirectingSso ? "Mengarahkan ke Humanis SSO" : "Masuk lewat Humanis SSO"}
                </span>
                <span aria-hidden="true">&rarr;</span>
              </a>

              <footer className="srikandi-card-foot">
                <Link className="text-link" href="/">
                  Kembali ke beranda
                </Link>
                {showPreview ? (
                  <Link className="login-preview-link" href="/preview/dashboard">
                    Lihat pratinjau lokal
                  </Link>
                ) : null}
              </footer>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
