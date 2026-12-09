"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { SentraRobot } from "@/components/robot/SentraRobot";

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
  const formError = errorNotice;

  return (
    <div className="srikandi-shell">
      <div className="srikandi-panel">
        <nav className="srikandi-top-nav" aria-label="Navigasi halaman masuk">
          <Link href="/">Beranda</Link>
          <Link href="/#perjalanan">Alur kerja</Link>
          <Link href="/masuk" className="is-active" aria-current="page">
            Masuk
          </Link>
          <Link href="/#ringkasan-akhir">Ringkasan</Link>
          <a href={humanisUrl} target="_blank" rel="noreferrer">
            Humanis
          </a>
        </nav>

        <div className="srikandi-split-body">
          <section className="srikandi-brand-col" aria-label="Identitas SENTRA">
            <div className="srikandi-logo-wrap">
              <Image
                src="/branding/sentra-logo.webp"
                alt="SENTRA, Sistem Tata Usaha SMK Tiara Nusa One"
                width={220}
                height={72}
                priority
              />
            </div>

            <SentraRobot
              expression={formError ? "shrug" : "idle"}
              size="md"
              enable3D
              interactive
              pointAtCta={ctaHovered}
              greetingText="Masuk ke SENTRA lewat SSO Humanis, ya"
              className="login-robot-guide"
            />

            <h1 id="login-title">SENTRA</h1>
            <p className="srikandi-brand-subtitle">Sistem Tata Usaha SMK Tiara Nusa One</p>
            <p className="srikandi-brand-desc">
              Ruang kerja terpadu surat keluar dinas, pencatatan tagihan siswa, dan pelaporan
              bidang dengan hak akses terkontrol Humanis Insight
            </p>

            <div className="srikandi-status-meta">
              <span className="srikandi-status-badge">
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
