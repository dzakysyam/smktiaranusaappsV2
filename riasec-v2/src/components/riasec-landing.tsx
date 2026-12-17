"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import Crosshair from "@/components/bits/crosshair";
import PillNav, { type PillNavItem } from "@/components/bits/pill-nav";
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
  const heroRef = useRef<HTMLElement | null>(null);
  const [activeHref, setActiveHref] = useState("#beranda");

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

  const ssoNavHref = isSignedIn
    ? isStaff
      ? "/bk"
      : "/asesmen"
    : "/api/auth/login?returnTo=/bk";

  const navItems = useMemo<PillNavItem[]>(
    () => [
      { label: "Beranda", href: "#beranda" },
      { label: "Yang diukur", href: "#tentang" },
      { label: "6 Tipe Holland", href: "#tipe" },
    ],
    [],
  );

  const errorMessage =
    errorCode === "sesi_sso_tidak_valid"
      ? "Sesi masuk SSO tidak valid atau sudah kedaluwarsa. Silakan coba masuk lagi."
      : errorCode === "idp_tidak_terjangkau"
        ? "Server SSO Humanis Insight sedang tidak terjangkau. Coba beberapa saat lagi."
        : errorCode
          ? "Gagal memverifikasi sesi SSO. Silakan masuk kembali lewat Humanis Insight."
          : null;

  return (
    <div id="beranda" className="min-h-screen bg-[#F7F6F1] text-[#182820]">
      {/* Header navigasi PillNav responsif + tombol Masuk SSO berwarna berbeda */}
      <header className="sticky top-0 z-40 border-b border-[#D9E1D9]/80 bg-[#F7F6F1]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 text-left no-underline">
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
            <div className="min-w-0">
              <span className="block text-base font-bold leading-tight text-[#182820]">RIASEC</span>
              <span className="block text-[11px] font-medium text-[#45594F]">SMK Tiara Nusa One</span>
            </div>
          </Link>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-2.5">
            <div className="min-w-0">
              <PillNav
                logo="/logo-tiara-nusa-sticker.png"
                logoAlt="SMK Tiara Nusa One"
                logoHref="#beranda"
                items={navItems}
                activeHref={activeHref}
                onItemClick={(item) => {
                  if (item.href?.startsWith("#")) {
                    setActiveHref(item.href);
                  }
                }}
                theme="light"
                layout="split"
                itemStyle="pill"
                hoverEffect="fill"
                indicator="dot"
                surface="glass"
                size="md"
                highlightColor="#1D7347"
                highlightTextColor="#ffffff"
                bounce={0.3}
                stretch={0.5}
                collapse="auto"
                intro
                ariaLabel="Navigasi utama RIASEC"
              />
            </div>

            <Link
              href={ssoNavHref}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full bg-[#0F2547] px-4 py-2 text-xs font-bold text-white shadow-sm ring-1 ring-[#0F2547]/15 transition hover:bg-[#193B70] sm:px-5 sm:text-sm"
            >
              <span>{isSignedIn ? userName || "Ruang Kerja" : "Masuk SSO"}</span>
            </Link>
          </div>
        </div>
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

        {/* Hero Panduan Karier Sekolah dengan Foto Gedung SMK Tiara Nusa (WebP) + Crosshair */}
        <section
          ref={heroRef}
          className="relative overflow-hidden border-b border-[#D9E1D9]/70 bg-[#EEF2EE]"
        >
          {/* Background foto gedung SMK Tiara Nusa (WebP teroptimasi) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hero-sekolah-riasec.webp"
              alt=""
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(108deg, rgba(247, 246, 241, 0.93) 0%, rgba(247, 246, 241, 0.84) 48%, rgba(243, 246, 242, 0.62) 100%)",
              }}
            />
          </div>

          <Crosshair
            containerRef={heroRef}
            color="#1D7347"
            targetEffect="lock"
            thickness={1}
            opacity={0.85}
            smoothing={0.35}
            showCoordinates
            lineStyle="solid"
            blendMode="normal"
            gap={0}
            fade={0}
            clickPulse
            hideCursor={false}
          />
          <div className="relative z-10 mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-7">
                <p className="inline-flex items-center gap-2 rounded-full border border-[#1D7347]/20 bg-white/85 px-3.5 py-1 text-xs font-semibold tracking-wide text-[#0B5146] backdrop-blur-xs">
                  <span className="sso-pulse-dot" aria-hidden="true" />
                  Bimbingan &amp; Konseling · SMK Tiara Nusa One
                </p>
                <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#182820] sm:text-4xl lg:text-5xl">
                  Kenali minat kariermu
                </h1>
                <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#2D4036] sm:text-lg">
                  Asesmen RIASEC membantu siswa SMK Tiara Nusa One memetakan minat, bakat, dan kecenderungan lingkungan kerja sebagai bahan refleksi bersama Guru BK untuk merencanakan PKL, studi lanjut, dan karier.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link
                    href={primaryHref}
                    data-crosshair-target
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#1D7347] px-7 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-[#155936]"
                  >
                    <span>{primaryLabel}</span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                  <span className="rounded-full bg-white/75 px-3.5 py-1.5 text-sm font-medium text-[#2D4036] backdrop-blur-xs">
                    Masuk dengan akun sekolah (SSO) · ±15 menit
                  </span>
                </div>

                <dl className="mt-10 grid grid-cols-2 gap-3.5 border-t border-[#182820]/12 pt-6 sm:grid-cols-4">
                  {[
                    { dt: "Aspek Minat", dd: "40 soal" },
                    { dt: "Aspek Bakat", dd: "8 soal" },
                    { dt: "Skala RIASEC", dd: "36 soal" },
                    { dt: "Refleksi Diri", dd: "5 isian" },
                  ].map((item) => (
                    <div
                      key={item.dt}
                      data-crosshair-target
                      className="rounded-xl border border-white/80 bg-white/82 px-3.5 py-3 shadow-xs backdrop-blur-md"
                    >
                      <dt className="text-xs font-medium text-[#45594F]">{item.dt}</dt>
                      <dd className="tabular mt-1 text-xl font-bold text-[#182820]">{item.dd}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <aside className="lg:col-span-5">
                <div
                  data-crosshair-target
                  className="rounded-2xl border border-white/80 bg-white/88 p-6 shadow-lg backdrop-blur-md"
                >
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
