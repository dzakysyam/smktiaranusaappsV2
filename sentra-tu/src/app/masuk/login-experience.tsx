"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { MotionConfig, motion } from "motion/react";

const SPRING_SNAPPY = { type: "spring" as const, stiffness: 310, damping: 25, mass: 0.85 };
const SPRING_SOFT = { type: "spring" as const, stiffness: 220, damping: 26, mass: 0.9 };

function subscribeClock(onChange: () => void) {
  const timer = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(timer);
}

function getClockSnapshot() {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}

const getServerClock = () => "";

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
  const clockLabel = useSyncExternalStore(subscribeClock, getClockSnapshot, getServerClock);
  const [spot, setSpot] = useState({ x: "50%", y: "20%" });

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="login-frame-body"
        style={{ "--login-spot-x": spot.x, "--login-spot-y": spot.y } as React.CSSProperties}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const x = (((e.clientX - rect.left) / rect.width) * 100).toFixed(1);
          const y = (((e.clientY - rect.top) / rect.height) * 100).toFixed(1);
          setSpot({ x: `${x}%`, y: `${y}%` });
        }}
      >
        <motion.section
          className="login-intro"
          aria-labelledby="login-title"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_SOFT}
        >
          <motion.div
            className="login-logo-wrap"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...SPRING_SNAPPY, delay: 0.04 }}
          >
            <Image
              src="/branding/sentra-logo.png"
              alt="SENTRA, Sistem Tata Usaha SMK Tiara Nusa One"
              width={265}
              height={87}
              priority
            />
          </motion.div>

          <motion.div
            className="login-live-strip"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING_SOFT, delay: 0.08 }}
          >
            <span className="login-live-chip">
              <span
                aria-hidden="true"
                className={`login-live-dot ${oidcConfigured ? "is-ready" : "is-pending"}`}
              />
              {oidcConfigured ? "OIDC siap terhubung" : "Menunggu konfigurasi OIDC"}
            </span>
            <span className="login-live-chip">Tujuan: {destinationLabel}</span>
            {clockLabel ? (
              <span className="login-live-chip tabular">{clockLabel} WIB</span>
            ) : null}
          </motion.div>

          <motion.h1
            id="login-title"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING_SOFT, delay: 0.12 }}
          >
            Masuk lewat SSO sekolah
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING_SOFT, delay: 0.16 }}
          >
            SENTRA dipakai petugas Tata Usaha SMK Tiara Nusa One untuk mengurus surat keluar,
            laporan, dan keuangan siswa melalui penyedia identitas resmi sekolah
          </motion.p>

          <motion.div
            className="login-relay"
            aria-label="Alur masuk terpusat"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING_SOFT, delay: 0.2 }}
          >
            <span className="login-relay-step">
              <strong>1</strong>
              <span>SENTRA</span>
            </span>
            <span className="login-relay-arrow" aria-hidden="true">
              &rarr;
            </span>
            <span className="login-relay-step">
              <strong>2</strong>
              <span>Humanis SSO</span>
            </span>
            <span className="login-relay-arrow" aria-hidden="true">
              &rarr;
            </span>
            <span className="login-relay-step">
              <strong>3</strong>
              <span>{destinationLabel}</span>
            </span>
          </motion.div>
        </motion.section>

        <motion.article
          className="login-card"
          aria-labelledby="login-card-title"
          initial={{ opacity: 0, y: 16, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...SPRING_SNAPPY, delay: 0.08 }}
        >
          <div className="login-card-head">
            <span className="login-card-sub">SMK Tiara Nusa One</span>
            <h2 id="login-card-title">Masuk ke SENTRA</h2>
            <p>Gunakan akun sekolah melalui layanan identitas resmi</p>
          </div>

          {errorNotice ? (
            <motion.div
              role="alert"
              aria-live="polite"
              className="login-alert"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={SPRING_SNAPPY}
            >
              <strong>Masuk belum berhasil</strong>
              <span>{errorNotice}</span>
            </motion.div>
          ) : null}

          <div className="login-guide">
            <div className="login-guide-copy">
              <strong>Humanis Insight (rencana SSO)</strong>
              <span>
                Pengalihan belum aktif sampai OIDC sekolah dikonfigurasi dan akun sekolah hanya
                dimasukkan di halaman penyedia identitas
              </span>
            </div>
          </div>

          <ul className="login-points" aria-label="Ketentuan masuk aman">
            <li>Autentikasi memakai standar OIDC Authorization Code dan PKCE</li>
            <li>Halaman SENTRA tidak meminta atau menyimpan kata sandi pengguna</li>
            <li>Izin akses petugas dan pemeriksa TU diperiksa ulang di server</li>
          </ul>

          <motion.div
            whileHover={{ y: -1.5 }}
            whileTap={{ scale: 0.985 }}
            transition={SPRING_SNAPPY}
          >
            <a
              className="button login-submit"
              href={loginHref}
              aria-busy={redirecting}
              onClick={() => setRedirecting(true)}
            >
              <span>
                {redirecting ? "Mengarahkan ke SSO sekolah" : "Lanjutkan lewat SSO"}
              </span>
              <span className="login-submit-arrow" aria-hidden="true">
                &rarr;
              </span>
            </a>
          </motion.div>

          <p className="login-note">
            Hanya untuk petugas yang berizin dan tombol menampilkan pemberitahuan tanpa meminta
            kata sandi jika SSO belum siap
          </p>

          {showPreview && (
            <div className="login-preview-box">
              <Link href="/preview/dashboard">PREVIEW / DATA DEMO</Link> · Lihat tampilan dashboard
              lokal tanpa login dengan formulir nonaktif
            </div>
          )}

          <div className="login-card-foot">
            <Link className="text-link" href="/">
              Kembali ke beranda
            </Link>
          </div>
        </motion.article>
      </div>
    </MotionConfig>
  );
}
