"use client";

import { useState } from "react";
import { IkonPanah } from "./ikon";

/** Halaman masuk bergaya Tracer Study: satu tombol menuju SSO Humanis Insight (PKCE S256). */
export function MasukSso({ returnTo, galat, keluar, oidcSiap, humanisUrl }: { returnTo: string; galat: string | null; keluar: boolean; oidcSiap: boolean; humanisUrl: string }) {
  const [mengarah, setMengarah] = useState(false);
  return (
    <main className="login-shell">
      <section className="login-card" aria-labelledby="judul-masuk">
        <div className="login-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-tiara-nusa.jpg" alt="Logo SMK Tiara Nusa One" width={48} height={48} className="login-logo" />
          <div>
            <p className="login-eyebrow">SMK Tiara Nusa One</p>
            <p className="login-system">PRESTA · Presensi QR Siswa</p>
          </div>
        </div>
        <header className="login-head">
          <h1 id="judul-masuk">Masuk ke Presta</h1>
          <p>Pindai QR, pantau kehadiran, dan verifikasi izin dalam satu tempat.</p>
        </header>
        {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}
        {keluar ? <div className="alert alert-ok" role="status">Anda sudah keluar dari Presta dengan aman.</div> : null}
        {oidcSiap ? (
          <a href={`/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`} className="login-submit" aria-busy={mengarah} onClick={() => setMengarah(true)}>
            <span>{mengarah ? "Mengarahkan ke Humanis Insight..." : "Masuk lewat Humanis Insight"}</span>
            <IkonPanah size={18} />
          </a>
        ) : (
          <div className="alert alert-info">
            <strong>SSO belum dikonfigurasi.</strong> Atur <code>OIDC_ISSUER</code> dan <code>OIDC_CLIENT_ID</code> di server Presta.
          </div>
        )}
        <p className="login-note">
          Masuk memakai akun SSO Humanis Insight untuk staf, guru, wali kelas, sekretaris, dan siswa.
        </p>
        <footer className="login-foot">
          <a href={`${humanisUrl}/modul`}>Portal Humanis Insight</a>
          <span className="login-meta">OIDC PKCE S256</span>
        </footer>
      </section>
    </main>
  );
}
