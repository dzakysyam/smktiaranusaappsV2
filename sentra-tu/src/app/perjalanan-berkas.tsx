"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { RobotBackdrop } from "@/components/robot/RobotBackdrop";
import { LandingSkeletonOverlay } from "@/components/landing-skeleton";
import type { RobotExpression, RobotStamp } from "@/components/robot/robot-types";
import { WordStaggerHeading } from "@/components/motion/TextMotion";
import TextType from "@/components/bits/text-type";
import { EcosystemMarquee } from "@/components/landing/EcosystemMarquee";
import { SchoolFooter } from "@/components/landing/SchoolFooter";

gsap.registerPlugin(ScrollTrigger);

export type DeskStep = {
  code: string;
  name: string;
  summary: string;
  highlights: string[];
  stamp: RobotStamp;
  expression: RobotExpression;
  folderTag: string;
};

export const DESK_STEPS: DeskStep[] = [
  {
    code: "01",
    name: "Data murid",
    summary:
      "Kelola data murid kelas 10 sampai 12 jurusan TJKT dan MPLB, lengkap dengan impor Excel serta catatan pindah atau lulus.",
    highlights: ["Kelas 10 sampai 12", "Jurusan TJKT & MPLB", "Impor berkas Excel"],
    stamp: null,
    expression: "wave",
    folderTag: "Buku Induk Murid",
  },
  {
    code: "02",
    name: "Tarif",
    summary:
      "Tetapkan nominal biaya Pangkal, SPP bulanan, dan Kegiatan tahunan sesuai angkatan dan tingkat kelas.",
    highlights: ["Biaya Pangkal kelas 10", "SPP per angkatan", "Kegiatan tahunan"],
    stamp: null,
    expression: "point",
    folderTag: "Daftar Tarif",
  },
  {
    code: "03",
    name: "Tagihan",
    summary:
      "Terbitkan tagihan per angkatan dengan jadwal SPP Juli sampai Juni serta pratinjau nominal sebelum disahkan.",
    highlights: ["SPP Juli sampai Juni", "Pratinjau nominal dulu", "Cegah tagihan ganda"],
    stamp: null,
    expression: "point",
    folderTag: "Berkas Tagihan",
  },
  {
    code: "04",
    name: "Loket pembayaran",
    summary:
      "Catat pembayaran tunai atau transfer di loket agar tunggakan langsung berkurang dan kwitansi bernomor urut siap dicetak.",
    highlights: ["Kwitansi bernomor urut", "Tutup tunggakan terlama", "Kontrol pembatalan Kepala TU"],
    stamp: "Diterima",
    expression: "celebrate",
    folderTag: "Loket & Kwitansi",
  },
  {
    code: "05",
    name: "Tunggakan",
    summary:
      "Pantau sisa tagihan setiap murid lintas tingkat agar tunggakan kelas 10 tetap tercatat sampai lunas di kelas 12.",
    highlights: ["Tunggakan terbawa lintas kelas", "Grid SPP 12 bulan", "Urut dari sisa terbesar"],
    stamp: "Lunas",
    expression: "point",
    folderTag: "Buku Tunggakan",
  },
  {
    code: "06",
    name: "Laporan",
    summary:
      "Susun rekap pembiayaan bulanan, semester, dan tahun ajaran lengkap dengan persentase capaian serta ekspor Excel berumus.",
    highlights: ["Bulanan, semester, tahunan", "Persentase otomatis", "Ekspor Excel berumus SUM"],
    stamp: null,
    expression: "think",
    folderTag: "Rekap Pembiayaan",
  },
  {
    code: "07",
    name: "Kepala Sekolah",
    summary:
      "Kirim ringkasan laporan bulanan ke Humanis Insight dan terima catatan tanggapan Kepala Sekolah dalam riwayat berversi.",
    highlights: ["Kirim ke Humanis Insight", "Tanggapan Kepala Sekolah", "Riwayat versi tercatat"],
    stamp: "Tepat waktu",
    expression: "celebrate",
    folderTag: "Persetujuan Pimpinan",
  },
];

const SUMMARY_POINTS = [
  {
    tone: "lavender" as const,
    title: "Administrasi lebih rapi",
    body: "Data murid, tarif per angkatan, dan tagihan SPP Juli sampai Juni tersimpan dalam satu struktur.",
  },
  {
    tone: "blue" as const,
    title: "Proses kerja lebih cepat",
    body: "Pembayaran di loket langsung mengurangi tunggakan dan menerbitkan nomor kwitansi otomatis.",
  },
  {
    tone: "green" as const,
    title: "Jejak keputusan lebih jelas",
    body: "Ringkasan bulanan dikirim ke Kepala Sekolah di Humanis Insight beserta catatan tanggapan.",
  },
];

export function PerjalananBerkasLanding({ showDevPreview }: { showDevPreview: boolean }) {
  const journeyRef = useRef<HTMLElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [ctaHovered, setCtaHovered] = useState(false);
  const [step6Smiled, setStep6Smiled] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  // Saat pengguna memilih meja lewat tombol, pemicu scroll diabaikan sampai guliran selesai.
  const jumpLockRef = useRef<number | null>(null);

  // Bar tahap menempel tepat di bawah header situs (pin), lalu ikut tergulir pergi setelah kartu terakhir
  // (hand off, karena induk sticky berakhir di daftar kartu). Saat menempel, celah di atasnya ditutup
  // supaya kartu yang sudah lewat tidak terlihat lagi di atas bar.
  useEffect(() => {
    const shell = journeyRef.current?.closest<HTMLElement>(".landing-shell");
    const bar = journeyRef.current?.querySelector<HTMLElement>(".journey-progress-bar");
    if (!shell || !bar) return;
    const header = document.querySelector<HTMLElement>(".site-header");
    let raf = 0;
    const sync = () => {
      raf = 0;
      const headerH = header && getComputedStyle(header).position === "sticky" ? header.getBoundingClientRect().height : 0;
      shell.style.setProperty("--landing-header-h", `${Math.round(headerH)}px`);
      const stickyTop = parseFloat(getComputedStyle(bar).top);
      const stuck = getComputedStyle(bar).position === "sticky" && Number.isFinite(stickyTop) && bar.getBoundingClientRect().top <= stickyTop + 0.5;
      bar.classList.toggle("is-stuck", stuck);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = typeof ResizeObserver !== "undefined" && header ? new ResizeObserver(schedule) : null;
    if (observer && header) observer.observe(header);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Meja 06/07: robot berpikir lalu tersenyum saat animasi aktif
  useEffect(() => {
    if (activeIndex !== 5 || reducedMotion) {
      return;
    }
    const timer = window.setTimeout(() => setStep6Smiled(true), 900);
    return () => {
      window.clearTimeout(timer);
      setStep6Smiled(false);
    };
  }, [activeIndex, reducedMotion]);

  // GSAP ScrollTrigger menyinkronkan robot dengan 7 tahap saat scroll aktif;
  // saat prefers-reduced-motion aktif, memakai IntersectionObserver statis tanpa gerak.
  useEffect(() => {
    const root = journeyRef.current;
    if (!root || typeof window === "undefined") return;

    const cards = Array.from(root.querySelectorAll<HTMLElement>("[data-desk-index]"));
    if (cards.length === 0) return;
    const pickDesk = (idx: number) => {
      if (jumpLockRef.current === null) setActiveIndex(idx);
    };

    if (reducedMotion) {
      if (typeof IntersectionObserver === "undefined") return;
      const observer = new IntersectionObserver(
        entries => {
          const visible = entries
            .filter(entry => entry.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          if (!visible) return;
          const idx = Number((visible.target as HTMLElement).dataset.deskIndex);
          if (!Number.isNaN(idx)) pickDesk(idx);
        },
        { rootMargin: "-35% 0px -35% 0px", threshold: [0.1, 0.4, 0.7] },
      );
      cards.forEach(card => observer.observe(card));
      return () => observer.disconnect();
    }

    // Gerak scroll mengikuti pola gsap.com: scrub mengikat progres animasi ke scrollbar dan
    // gsap.matchMedia memisahkan versi layar lebar dan ponsel. Opasitas awal tidak pernah 0,
    // jadi isi kartu tetap terbaca bila skrip terlambat.
    const mm = gsap.matchMedia();
    const list = root.querySelector<HTMLElement>(".desk-ledger-list");
    const fill = root.querySelector<HTMLElement>(".journey-progress-fill");
    mm.add({ wide: "(min-width: 768px)", narrow: "(max-width: 767px)" }, context => {
      const wide = Boolean(context.conditions?.wide);
      if (list && fill) {
        gsap.fromTo(
          fill,
          { scaleX: 0 },
          { scaleX: 1, ease: "none", scrollTrigger: { trigger: list, start: "top 70%", end: "bottom 60%", scrub: 1 } },
        );
      }
      cards.forEach(card => {
        const body = card.querySelector<HTMLElement>(".desk-row-body");
        const num = card.querySelector<HTMLElement>(".desk-big-num");
        if (body) {
          gsap.fromTo(
            body,
            { y: wide ? 48 : 24, autoAlpha: 0.3 },
            { y: 0, autoAlpha: 1, ease: "power2.out", scrollTrigger: { trigger: card, start: "top 94%", end: "top 64%", scrub: 1 } },
          );
        }
        if (num && wide) {
          gsap.fromTo(
            num,
            { y: 18 },
            { y: -18, ease: "none", scrollTrigger: { trigger: card, start: "top bottom", end: "bottom top", scrub: 1 } },
          );
        }
      });
    });

    const ctx = gsap.context(() => {
      cards.forEach((card, idx) => {
        ScrollTrigger.create({
          trigger: card,
          start: "top 62%",
          end: "bottom 38%",
          onToggle: self => {
            if (self.isActive) pickDesk(idx);
          },
          onEnter: () => pickDesk(idx),
          onEnterBack: () => pickDesk(idx),
        });
      });
    }, root);
    ScrollTrigger.refresh();

    return () => {
      ctx.revert();
      mm.revert();
    };
  }, [reducedMotion]);

  const currentDesk = DESK_STEPS[activeIndex] ?? DESK_STEPS[0];
  const nextDesk = DESK_STEPS[activeIndex + 1] ?? null;
  const journeyExpression: RobotExpression =
    activeIndex === 5 && step6Smiled && !reducedMotion ? "celebrate" : currentDesk.expression;

  function jumpToDesk(index: number) {
    setActiveIndex(index);
    jumpLockRef.current = index;
    const release = () => {
      jumpLockRef.current = null;
      setActiveIndex(index);
      window.removeEventListener("scrollend", release);
    };
    window.addEventListener("scrollend", release, { once: true });
    window.setTimeout(release, 1400);
    const el = document.getElementById(`tahap-${DESK_STEPS[index].code}`);
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    }
  }

  return (
    <div className="landing-shell sentra-landing">
      <LandingSkeletonOverlay label="Memuat pratinjau SENTRA TU" />
      <RobotBackdrop
        expressions={{ hero: ctaHovered ? "point" : "wave", journey: journeyExpression, summary: "celebrate" }}
        greetings={{
          hero: "Geser pelan-pelan ke bawah, yuk kita intip tujuh tahap kerja Tata Usaha bareng",
          journey:
            activeIndex === DESK_STEPS.length - 1
              ? `Ini tahap terakhir, ${currentDesk.name}. Habis ini kita lihat ringkasannya`
              : `Sekarang kita di tahap ${currentDesk.code}, ${currentDesk.name}. Geser lagi untuk lanjut ke ${DESK_STEPS[activeIndex + 1].name}`,
          summary: "Semua tahap sudah kita lewati. Kalau sudah siap, langsung masuk ke SENTRA ya",
        }}
        deskCode={currentDesk.code}
      />
      {/* 1. Hero mobile-first pada kanvas Cream (#F8F3E8) dari Humanis Insight.fig */}
      <section id="beranda" className="sentra-hero" aria-labelledby="hero-title">
        <div className="home-container">
          <div className="sentra-hero-grid">
            <div className="sentra-hero-copy">
              <p className="sentra-hero-school">Tata Usaha SMK Tiara Nusa One</p>

              <div className="sentra-hero-title-slot">
                <TextType
                  as="h1"
                  id="hero-title"
                  className="sentra-hero-title"
                  text={[
                    "Ruang kerja Tata Usaha",
                    "Kelola data murid & SPP",
                    "Laporan keuangan sekolah",
                  ]}
                  typingSpeed={75}
                  pauseDuration={1500}
                  deletingSpeed={50}
                  deleteMode="backspace"
                  typeEffect="none"
                  mistakes={0}
                  cursorStyle="underscore"
                  cursorGlide
                  showCursor
                  cursorColor="currentColor"
                  prefixColor="currentColor"
                  cursorBlinkDuration={0.5}
                  cursorCharacter="_"
                  prefix=""
                />
              </div>

              <p className="sentra-hero-lead">
                Kelola data murid, pembayaran, dan laporan sekolah.
              </p>

              <div className="sentra-hero-actions">
                <a
                  href="#perjalanan"
                  className="button sentra-cta-primary"
                  onMouseEnter={() => setCtaHovered(true)}
                  onMouseLeave={() => setCtaHovered(false)}
                  onFocus={() => setCtaHovered(true)}
                  onBlur={() => setCtaHovered(false)}
                >
                  Lihat alur kerja
                </a>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 2. Marquee ekosistem SMK Tiara Nusa One (selaras dengan Humanis Insight) */}
      <EcosystemMarquee />

      {/* 3. Alur kerja 7 meja Tata Usaha */}
      <section
        id="perjalanan"
        ref={journeyRef}
        className="journey-section"
        aria-labelledby="journey-heading"
      >
        <div className="home-container">
          <div className="journey-intro">
            <div className="journey-intro-head">
              <WordStaggerHeading
                id="journey-heading"
                text="Alur kerja Tata Usaha"
                className="sentra-section-title"
              />
              <p className="journey-intro-lead">
                Setiap berkas berjalan berurutan dari pendaftaran murid sampai pengiriman laporan ke Kepala Sekolah lewat Humanis Insight.
              </p>
            </div>
            <a href="#ringkasan-akhir" className="journey-skip-inline">
              Lompati ke ringkasan
            </a>
          </div>

          <div className="journey-progress-bar" role="region" aria-label="Indikator tahap alur kerja">
            <span className="journey-progress-track" aria-hidden="true">
              <span className="journey-progress-fill" />
            </span>
            <div className="journey-progress-status">
              <strong className="num-col">{currentDesk.code} / 07</strong>
              <span className="journey-progress-name">{currentDesk.name}</span>
              <span className="journey-progress-next">
                {nextDesk ? `Berikutnya: ${nextDesk.name}` : "Tahap akhir sebelum masuk"}
              </span>
            </div>
            <div className="journey-step-pills" role="tablist" aria-label="Pilih tahap kerja">
              {DESK_STEPS.map((desk, idx) => (
                <button
                  key={desk.code}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIndex}
                  className={`journey-step-pill${idx === activeIndex ? " is-active" : ""}`}
                  aria-label={`Tahap ${desk.code}, ${desk.name}`}
                  onClick={() => jumpToDesk(idx)}
                >
                  {desk.code}
                </button>
              ))}
            </div>
          </div>

          <div className="journey-split-grid">
            <ol className="desk-ledger-list">
              {DESK_STEPS.map((desk, idx) => {
                const isActive = idx === activeIndex;
                const nextStepName = DESK_STEPS[idx + 1]?.name;
                return (
                  <li
                    key={desk.code}
                    id={`tahap-${desk.code}`}
                    data-desk-index={idx}
                    className={`desk-row${isActive ? " is-active" : ""}`}
                  >
                    <div className="desk-row-index">
                      <span className="desk-big-num num-col">{desk.code}</span>
                    </div>

                    <div className="desk-row-body">
                      <div className="desk-card-head">
                        <h3>{desk.name}</h3>
                        <div className="desk-row-tags">
                          <span className="desk-folder-tab">{desk.folderTag}</span>
                          {desk.stamp ? (
                            <span
                              className={`tu-stamp is-stamp-${desk.stamp.toLowerCase().replace(/\s+/g, "-")}`}
                            >
                              {desk.stamp}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <p className="desk-card-summary">{desk.summary}</p>

                      <ul className="desk-highlights">
                        {desk.highlights.map(item => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>

                      <div className="desk-card-foot">
                        <span className="muted">
                          {nextStepName ? `Berikutnya: ${nextStepName}` : "Siap masuk ke ruang kerja"}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>

          </div>

        </div>
      </section>

      {/* 4. Penutup tenang pada Surface (#FFFDF8) tanpa kartu seragam */}
      <section id="ringkasan-akhir" className="sentra-summary-section" aria-labelledby="summary-title">
        <div className="home-container">
          <div className="sentra-summary-grid">
            <div className="sentra-summary-cta">
              <WordStaggerHeading
                id="summary-title"
                text="Siap dipakai setiap hari"
                className="sentra-section-title"
              />
              <p className="sentra-summary-lead">
                Gunakan tombol Masuk ke SENTRA di kanan atas untuk mengelola data murid, loket pembayaran, tunggakan, surat keluar, dan laporan pembiayaan.
              </p>
            </div>

            <ul className="sentra-summary-list">
              {SUMMARY_POINTS.map(item => (
                <li key={item.title} className="sentra-summary-item">
                  <span className={`summary-marker is-${item.tone}`} aria-hidden="true" />
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {showDevPreview ? (
            <div className="module-preview sentra-dev-preview" aria-label="Pratinjau modul lokal">
              <div className="module-preview-heading">
                <div>
                  <span className="badge badge-warning">Pratinjau lokal</span>
                  <p>
                    Tampilan lokal memakai data contoh, bukan data sekolah, dengan semua aksi dinonaktifkan.
                  </p>
                </div>
                <Link className="button button-secondary button-sm" href="/preview/dashboard">
                  Buka pratinjau beranda
                </Link>
              </div>

              <div className="module-preview-grid">
                <Link className="module-card sentra-dev-card" href="/preview/surat-keluar">
                  <strong>Surat keluar</strong>
                  <p>Alur draf, pengajuan, dan verifikasi surat dinas TU</p>
                </Link>
                <Link className="module-card sentra-dev-card" href="/preview/laporan">
                  <strong>Laporan</strong>
                  <p>Rekap pembiayaan bulanan, semester, tahunan, dan pengiriman ke Humanis</p>
                </Link>
                <Link className="module-card sentra-dev-card" href="/preview/keuangan">
                  <strong>Keuangan siswa</strong>
                  <p>Loket pembayaran, tunggakan lintas kelas, dan riwayat kwitansi</p>
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <SchoolFooter />
    </div>
  );
}
