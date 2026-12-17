"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Compass, Menu, X } from "lucide-react";
import StickerPeel from "@/components/sticker-peel";
import { SchoolFooter } from "@/components/school-footer";
import { RIASEC_META, type RiasecCode } from "@/lib/riasec-instrument";

const PARTS = [
  {
    no: "01",
    title: "Aspek Minat",
    count: "40 pernyataan",
    desc: "Mengukur ketertarikan pada 8 bidang mulai dari akademik, sains teknologi, seni, bahasa, sosial, olahraga, wirausaha, hingga digital.",
  },
  {
    no: "02",
    title: "Aspek Bakat",
    count: "8 pernyataan",
    desc: "Memetakan potensi kecerdasan majemuk seperti linguistik, logika matematika, visual spasial, kinestetik, musik, hingga interpersonal.",
  },
  {
    no: "03",
    title: "Tipe RIASEC Holland",
    count: "36 pernyataan",
    desc: "Menentukan kecenderungan 6 lingkungan kerja (R, I, A, S, E, C) serta kode Holland tiga huruf sebagai bahan refleksi karier.",
  },
  {
    no: "04",
    title: "Refleksi Terbuka",
    count: "5 pertanyaan",
    desc: "Mencatat cita-cita, kegiatan favorit, prestasi, keterampilan yang ingin diasah, dan dukungan yang diharapkan dari Guru BK.",
  },
];

const CODES: readonly RiasecCode[] = ["R", "I", "A", "S", "E", "C"];

export function RiasecLanding({
  isSignedIn,
  isStaff,
  userName,
  errorCode,
  humanisPortalUrl,
}: {
  isSignedIn: boolean;
  isStaff: boolean;
  userName?: string;
  errorCode?: string;
  humanisPortalUrl: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const primaryHref = isSignedIn
    ? isStaff
      ? "/bk"
      : "/asesmen"
    : "/api/auth/login?returnTo=/asesmen";
  const primaryLabel = isSignedIn
    ? isStaff
      ? "Buka Dashboard BK"
      : "Lanjut ke Asesmen"
    : "Mulai asesmen";

  const errorMessage =
    errorCode === "sesi_sso_tidak_valid"
      ? "Sesi masuk SSO tidak valid atau sudah kedaluwarsa. Silakan coba masuk lagi."
      : errorCode === "idp_tidak_terjangkau"
        ? "Server SSO Humanis Insight sedang tidak terjangkau. Coba beberapa saat lagi."
        : errorCode
          ? "Gagal memverifikasi sesi SSO. Silakan masuk kembali lewat Humanis Insight."
          : null;

  return (
    <div className="min-h-screen bg-[#F7F6F1] text-[#182820]">
      {/* Header navigasi responsif dengan hamburger di mobile */}
      <header className="sticky top-0 z-40 border-b border-[#D9E1D9] bg-[#F7F6F1]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3 text-left no-underline">
            <div className="relative h-10 w-10 shrink-0">
              <StickerPeel
                imageSrc="/logo-tiara-nusa-sticker.png"
                width={40}
                finish="gloss"
                peelBackHoverPct={22}
                peelBackActivePct={36}
                draggable={false}
                intro={false}
              />
            </div>
            <div>
              <span className="block text-base font-bold leading-tight text-[#182820]">RIASEC</span>
              <span className="block text-xs text-[#45594F]">SMK Tiara Nusa One</span>
            </div>
          </Link>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-6 md:flex">
            <a href="#tentang" className="text-sm font-medium text-[#45594F] hover:text-[#0B5146]">
              Yang diukur
            </a>
            <a href="#tipe" className="text-sm font-medium text-[#45594F] hover:text-[#0B5146]">
              6 Tipe Holland
            </a>
            <a
              href={`${humanisPortalUrl}/modul`}
              className="text-sm font-medium text-[#45594F] hover:text-[#0B5146]"
            >
              Humanis Insight
            </a>
            <Link
              href={isSignedIn ? (isStaff ? "/bk" : "/asesmen") : "/api/auth/login?returnTo=/bk"}
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#0B5146] px-4 py-2 text-sm font-semibold text-[#0B5146] transition hover:bg-[#0B5146] hover:text-white"
            >
              {isSignedIn ? userName || "Ruang Kerja" : "Masuk SSO"}
            </Link>
          </nav>

          <button
            type="button"
            aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            aria-expanded={menuOpen}
            aria-controls="riasec-mobile-nav"
            onClick={() => setMenuOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#D9E1D9] bg-white text-[#182820] md:hidden"
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>

        {menuOpen ? (
          <nav
            id="riasec-mobile-nav"
            aria-label="Navigasi mobile"
            className="border-t border-[#D9E1D9] bg-white px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              <a
                href="#tentang"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#182820] hover:bg-[#F7F6F1]"
              >
                Yang diukur
              </a>
              <a
                href="#tipe"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#182820] hover:bg-[#F7F6F1]"
              >
                6 Tipe Holland
              </a>
              <a
                href={`${humanisPortalUrl}/modul`}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-[#182820] hover:bg-[#F7F6F1]"
              >
                Humanis Insight
              </a>
              <Link
                href={primaryHref}
                onClick={() => setMenuOpen(false)}
                className="mt-2 flex min-h-[44px] items-center justify-center rounded-full bg-[#0B5146] px-4 text-sm font-semibold text-white"
              >
                {primaryLabel}
              </Link>
            </div>
          </nav>
        ) : null}
      </header>

      <main>
        {errorMessage ? (
          <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
            <div
              role="alert"
              className="rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-sm font-medium text-[#b42318]"
            >
              {errorMessage}
            </div>
          </div>
        ) : null}

        {/* Hero Panduan Karier Sekolah */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <p className="text-sm font-semibold tracking-wide text-[#0B5146]">
                Bimbingan &amp; Konseling · SMK Tiara Nusa One
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#182820] sm:text-4xl lg:text-5xl">
                Kenali minat kariermu
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#45594F] sm:text-lg">
                Asesmen RIASEC membantu siswa SMK Tiara Nusa One memetakan minat, bakat, dan kecenderungan lingkungan kerja sebagai bahan refleksi bersama Guru BK untuk merencanakan PKL, studi lanjut, dan karier.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href={primaryHref}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#0B5146] px-7 py-3 text-base font-semibold text-white transition hover:bg-[#083E35]"
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <span className="text-sm text-[#45594F]">
                  Masuk dengan akun sekolah (SSO Humanis Insight) · ±15 menit
                </span>
              </div>

              <dl className="mt-10 grid grid-cols-2 gap-4 border-t border-[#D9E1D9] pt-6 sm:grid-cols-4">
                <div>
                  <dt className="text-xs font-medium text-[#45594F]">Aspek Minat</dt>
                  <dd className="tabular mt-1 text-xl font-bold text-[#182820]">40 soal</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[#45594F]">Aspek Bakat</dt>
                  <dd className="tabular mt-1 text-xl font-bold text-[#182820]">8 soal</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[#45594F]">Skala RIASEC</dt>
                  <dd className="tabular mt-1 text-xl font-bold text-[#182820]">36 soal</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[#45594F]">Refleksi Diri</dt>
                  <dd className="tabular mt-1 text-xl font-bold text-[#182820]">5 isian</dd>
                </div>
              </dl>
            </div>

            <aside className="lg:col-span-5">
              <div className="rounded-2xl border border-[#D9E1D9] bg-white p-6">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFE4A3] text-[#4A3400]">
                    <Compass size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-[#182820]">Alur pengisian siswa</h2>
                    <p className="text-xs text-[#45594F]">Tersimpan rapi untuk konseling BK</p>
                  </div>
                </div>
                <ol className="mt-5 space-y-3 text-sm">
                  {[
                    "Masuk dengan akun SSO sekolah dan konfirmasi data kelas.",
                    "Isi pernyataan Minat, Bakat, RIASEC (skala 1–4), dan Refleksi.",
                    "Tinjau kembali kelengkapan jawaban pada halaman Review.",
                    "Lihat kode Holland, enam skor minat, dan langkah eksplorasi.",
                  ].map((step, idx) => (
                    <li key={step} className="flex items-start gap-3">
                      <span className="tabular mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E7F2EF] text-xs font-bold text-[#0B5146]">
                        {idx + 1}
                      </span>
                      <span className="text-[#182820]">{step}</span>
                    </li>
                  ))}
                </ol>
                <div className="mt-5 rounded-xl bg-[#F7F6F1] p-3.5 text-xs leading-relaxed text-[#45594F]">
                  Hasil asesmen bersifat panduan refleksi dan diskusi bersama Guru BK, bukan penentu tunggal pilihan karier.
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* Bagian yang diukur */}
        <section id="tentang" className="border-t border-[#D9E1D9] bg-white py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold text-[#182820] sm:text-3xl">
                Empat bagian dalam satu asesmen
              </h2>
              <p className="mt-2 text-sm text-[#45594F] sm:text-base">
                Instrumen disusun sesuai pedoman layanan BK SMK Tiara Nusa One agar gambaran minat dan bakat siswa tersaji utuh.
              </p>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {PARTS.map((part) => (
                <article
                  key={part.no}
                  className="rounded-2xl border border-[#D9E1D9] bg-[#F7F6F1] p-5"
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="tabular text-[#0B5146]">{part.no}</span>
                    <span className="rounded-md bg-[#FFE4A3] px-2 py-0.5 text-[#4A3400]">
                      {part.count}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[#182820]">{part.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#45594F]">{part.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 6 Tipe Holland */}
        <section id="tipe" className="border-t border-[#D9E1D9] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold text-[#182820] sm:text-3xl">
                Enam tipe minat karier Holland
              </h2>
              <p className="mt-2 text-sm text-[#45594F] sm:text-base">
                Setiap siswa memiliki kombinasi unik dari keenam tipe berikut. Tiga skor tertinggi membentuk kode Holland Anda.
              </p>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {CODES.map((code) => {
                const meta = RIASEC_META[code];
                return (
                  <article
                    key={code}
                    className="rounded-2xl border border-[#D9E1D9] bg-white p-5"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white"
                        style={{ backgroundColor: meta.color }}
                      >
                        {code}
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-[#182820]">{meta.name}</h3>
                        <p className="text-xs text-[#45594F]">{meta.subtitle}</p>
                      </div>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[#45594F]">
                      {meta.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <SchoolFooter humanisPortalUrl={humanisPortalUrl} ssoEntryHref={primaryHref} />
    </div>
  );
}
