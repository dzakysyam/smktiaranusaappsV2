"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";

type LoginExperienceProps = {
  loginHref: string;
  destinationLabel: string;
  oidcConfigured: boolean;
  showPreview: boolean;
  errorNotice: string | null;
};

export function LoginExperience({
  loginHref,
  destinationLabel,
  oidcConfigured,
  showPreview,
  errorNotice,
}: LoginExperienceProps) {
  const [redirecting, setRedirecting] = useState(false);

  return (
    <section className="login-card" aria-labelledby="login-title">
      <div className="login-brand">
        <Image
          src="/branding/sentra-logo.png"
          alt="SENTRA, Sistem Tata Usaha SMK Tiara Nusa One"
          width={196}
          height={64}
          priority
        />
      </div>

      <header className="login-head">
        <h1 id="login-title">Masuk ke SENTRA</h1>
        <p>Autentikasi terpusat melalui akun sekolah Humanis Insight</p>
      </header>

      {errorNotice ? (
        <div role="alert" aria-live="polite" className="login-alert">
          <strong>Masuk belum berhasil</strong>
          <span>{errorNotice}</span>
        </div>
      ) : null}

      {!oidcConfigured ? (
        <div className="login-config-note">
          <strong>Humanis Insight (rencana SSO)</strong>
          <span>Pengalihan belum aktif sampai OIDC sekolah dikonfigurasi</span>
        </div>
      ) : null}

      <a
        className="button login-submit"
        href={loginHref}
        aria-busy={redirecting}
        onClick={() => setRedirecting(true)}
      >
        <span>
          {redirecting ? "Mengarahkan ke Humanis Insight" : "Masuk lewat Humanis Insight"}
        </span>
        <span className="login-submit-arrow" aria-hidden="true">
          &rarr;
        </span>
      </a>

      {oidcConfigured ? (
        <p className="login-status-line">
          <span aria-hidden="true" className="login-live-dot is-ready" />
          <span>Terhubung ke Humanis Insight · Tujuan: {destinationLabel}</span>
        </p>
      ) : null}

      <footer className="login-card-foot">
        <Link className="text-link" href="/">
          Kembali ke beranda
        </Link>
        {showPreview ? (
          <Link className="login-preview-link" href="/preview/dashboard">
            PREVIEW / DATA DEMO
          </Link>
        ) : null}
      </footer>
    </section>
  );
}
