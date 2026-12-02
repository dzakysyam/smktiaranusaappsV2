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

const CAPTCHA_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateCaptchaCode(): string {
  let code = "";
  for (let i = 0; i < 5; i += 1) {
    code += CAPTCHA_ALPHABET[Math.floor(Math.random() * CAPTCHA_ALPHABET.length)];
  }
  return code;
}

export function LoginExperience({
  loginHref,
  returnTo,
  destinationLabel,
  oidcConfigured,
  showPreview,
  errorNotice,
  humanisUrl,
}: LoginExperienceProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [captchaExpected, setCaptchaExpected] = useState("TN7K4");
  const [captchaInput, setCaptchaInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [redirectingSso, setRedirectingSso] = useState(false);
  const [ctaHovered, setCtaHovered] = useState(false);
  const [formError, setFormError] = useState<string | null>(errorNotice);

  function refreshCaptcha() {
    setCaptchaExpected(generateCaptchaCode());
    setCaptchaInput("");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    if (!identifier.trim() || !password) {
      setFormError("Nama pengguna dan kata sandi wajib diisi");
      return;
    }

    if (captchaInput.trim().toUpperCase() !== captchaExpected) {
      setFormError("Kode verifikasi belum sesuai, silakan periksa kembali");
      refreshCaptcha();
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/credentials", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          returnTo,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; redirectTo?: string; error?: string }
        | null;

      if (!response.ok || !data?.ok) {
        setFormError(data?.error || "Masuk belum berhasil, periksa kredensial Anda");
        refreshCaptcha();
        setSubmitting(false);
        return;
      }

      window.location.assign(data.redirectTo || returnTo || "/surat");
    } catch {
      setFormError("Gagal terhubung ke layanan autentikasi sekolah");
      setSubmitting(false);
    }
  }

  return (
    <div className="srikandi-shell">
      <div className="srikandi-panel">
        <nav className="srikandi-top-nav" aria-label="Navigasi halaman masuk">
          <Link href="/">Beranda</Link>
          <Link href="/#perjalanan">Perjalanan</Link>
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
                src="/branding/sentra-logo.png"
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
              greetingText="Masukkan akun sekolah atau gunakan Humanis SSO"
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

              <form className="srikandi-form" onSubmit={handleSubmit} noValidate>
                <label className="srikandi-field">
                  <span>Nama Pengguna</span>
                  <input
                    type="text"
                    name="identifier"
                    autoComplete="username"
                    placeholder="Masukkan NIP atau nama pengguna"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </label>

                <label className="srikandi-field">
                  <span>Kata Sandi</span>
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi akun sekolah"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </label>

                <label className="srikandi-check-row">
                  <input
                    type="checkbox"
                    checked={showPassword}
                    onChange={(e) => setShowPassword(e.target.checked)}
                    disabled={submitting}
                  />
                  <span>Lihat Kata Sandi</span>
                </label>

                <div className="srikandi-captcha-block">
                  <div className="srikandi-captcha-row">
                    <div className="srikandi-captcha-box" aria-label="Kode verifikasi keamanan">
                      {captchaExpected}
                    </div>
                    <button
                      type="button"
                      className="srikandi-captcha-refresh"
                      onClick={refreshCaptcha}
                      aria-label="Muat ulang kode verifikasi"
                    >
                      Muat ulang
                    </button>
                  </div>
                  <input
                    type="text"
                    name="captcha"
                    inputMode="text"
                    autoComplete="off"
                    placeholder="Ketik kode verifikasi"
                    aria-label="Ketik kode verifikasi"
                    value={captchaInput}
                    onChange={(e) => setCaptchaInput(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="srikandi-submit-btn"
                  disabled={submitting}
                  aria-busy={submitting}
                  onMouseEnter={() => setCtaHovered(true)}
                  onMouseLeave={() => setCtaHovered(false)}
                  onFocus={() => setCtaHovered(true)}
                  onBlur={() => setCtaHovered(false)}
                >
                  {submitting ? "Memproses" : "Masuk"}
                </button>
              </form>

              <div className="srikandi-divider" aria-hidden="true">
                <span>atau</span>
              </div>

              <a
                className="srikandi-sso-btn"
                href={loginHref}
                aria-busy={redirectingSso}
                onClick={() => setRedirectingSso(true)}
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
