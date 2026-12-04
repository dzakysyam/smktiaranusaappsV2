"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SentraRobot } from "@/components/robot/SentraRobot";
import type { RobotExpression, RobotStamp } from "@/components/robot/robot-types";
import { TypewriterText, WordStaggerHeading } from "@/components/motion/TextMotion";
import { EcosystemMarquee } from "@/components/landing/EcosystemMarquee";

gsap.registerPlugin(ScrollTrigger);

export type DeskStep = {
  code: string;
  name: string;
  summary: string;
  highlights: string[];
  stamp: RobotStamp;
  expression: RobotExpression;
  robotNote: string;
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
    robotNote: "Menyapa dari meja data murid",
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
    robotNote: "Menunjuk daftar tarif per angkatan",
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
    robotNote: "Menyiapkan map tagihan tahun ajaran",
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
    robotNote: "Merayakan kwitansi yang langsung tercatat",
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
    robotNote: "Menunjuk rincian sisa tagihan murid",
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
    robotNote: "Menghitung rekap dan persentase laporan",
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
    robotNote: "Menampilkan cap tepat waktu ke Kepala Sekolah",
    folderTag: "Persetujuan Pimpinan",
  },
];

const QUEUE_BOARD_EXAMPLES = [
  { ticket: "L-01", service: "Pembayaran SPP bulanan", stamp: "Diterima" as const },
  { ticket: "L-02", service: "Pelunasan kegiatan tahunan", stamp: "Lunas" as const },
  { ticket: "L-03", service: "Pengiriman laporan bulanan", stamp: "Tepat waktu" as const },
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

  // GSAP ScrollTrigger menyinkronkan robot dengan 7 meja saat scroll aktif;
  // saat prefers-reduced-motion aktif, memakai IntersectionObserver statis tanpa gerak.
  useEffect(() => {
    const root = journeyRef.current;
    if (!root || typeof window === "undefined") return;

    const cards = Array.from(root.querySelectorAll<HTMLElement>("[data-desk-index]"));
    if (cards.length === 0) return;

    if (reducedMotion) {
      if (typeof IntersectionObserver === "undefined") return;
      const observer = new IntersectionObserver(
        entries => {
          const visible = entries
            .filter(entry => entry.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          if (!visible) return;
          const idx = Number((visible.target as HTMLElement).dataset.deskIndex);
          if (!Number.isNaN(idx)) setActiveIndex(idx);
        },
        { rootMargin: "-35% 0px -35% 0px", threshold: [0.1, 0.4, 0.7] },
      );
      cards.forEach(card => observer.observe(card));
      return () => observer.disconnect();
    }

    const ctx = gsap.context(() => {
      cards.forEach((card, idx) => {
        ScrollTrigger.create({
          trigger: card,
          start: "top 62%",
          end: "bottom 38%",
          onToggle: self => {
            if (self.isActive) setActiveIndex(idx);
          },
          onEnter: () => setActiveIndex(idx),
          onEnterBack: () => setActiveIndex(idx),
        });
      });
    }, root);
    ScrollTrigger.refresh();

    return () => ctx.revert();
  }, [reducedMotion]);

  const currentDesk = DESK_STEPS[activeIndex] ?? DESK_STEPS[0];
  const nextDesk = DESK_STEPS[activeIndex + 1] ?? null;
  const journeyExpression: RobotExpression =
    activeIndex === 5 && step6Smiled && !reducedMotion ? "celebrate" : currentDesk.expression;

  function jumpToDesk(index: number) {
    setActiveIndex(index);
    const el = document.getElementById(`meja-${DESK_STEPS[index].code}`);
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    }
  }

  return (
    <div className="landing-shell sentra-landing">
      {/* 1. Hero mobile-first pada kanvas Cream (#F8F3E8) dari Humanis Insight.fig */}
      <section id="beranda" className="sentra-hero" aria-labelledby="hero-title">
        <div className="home-container">
          <div className="sentra-hero-grid">
            <div className="sentra-hero-copy">
              <p className="sentra-hero-school">Tata Usaha SMK Tiara Nusa One</p>

              <h1 id="hero-title" className="sentra-hero-title">
                Ruang kerja Tata Usaha
              </h1>

              <TypewriterText
                text="Kelola data murid, pembayaran, dan laporan sekolah."
                className="sentra-hero-lead"
              />

              <div className="sentra-hero-actions">
                <Link
                  href="/masuk"
                  className="button sentra-cta-primary"
                  onMouseEnter={() => setCtaHovered(true)}
                  onMouseLeave={() => setCtaHovered(false)}
                  onFocus={() => setCtaHovered(true)}
                  onBlur={() => setCtaHovered(false)}
                >
                  Masuk ke SENTRA
                </Link>
                <a href="#perjalanan" className="sentra-cta-secondary">
                  Lihat alur kerja
                </a>
              </div>
            </div>

            <div className="sentra-hero-stage" aria-label="Pemandu berkas Tata Usaha">
              <div className="sentra-hero-robot-plinth">
                <SentraRobot
                  expression="wave"
                  size="lg"
                  enable3D
                  interactive
                  pointAtCta={ctaHovered}
                  greetingText="Halo, gulir ke bawah untuk melihat alur kerja Tata Usaha"
                />
              </div>
              <p className="sentra-hero-robot-hint">
                Ketuk pemandu untuk sapaan singkat, lalu gulir untuk menelusuri tujuh meja kerja
              </p>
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
            <div className="journey-progress-status">
              <strong className="num-col">Meja {currentDesk.code} / 07</strong>
              <span className="journey-progress-name">{currentDesk.name}</span>
              <span className="journey-progress-next">
                {nextDesk ? `Berikutnya: ${nextDesk.name}` : "Tahap akhir sebelum masuk"}
              </span>
            </div>
            <div className="journey-step-pills" role="tablist" aria-label="Pilih meja kerja">
              {DESK_STEPS.map((desk, idx) => (
                <button
                  key={desk.code}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIndex}
                  className={`journey-step-pill${idx === activeIndex ? " is-active" : ""}`}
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
                    id={`meja-${desk.code}`}
                    data-desk-index={idx}
                    className={`desk-row${isActive ? " is-active" : ""}`}
                  >
                    <div className="desk-row-index">
                      <span className="desk-big-num num-col">{desk.code}</span>
                      <span className="desk-step-code num-col">Meja {desk.code} / 07</span>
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
                          {nextStepName ? `Meja berikutnya: ${nextStepName}` : "Siap masuk ke ruang kerja"}
                        </span>
                        <button
                          type="button"
                          className="desk-focus-btn"
                          onClick={() => setActiveIndex(idx)}
                        >
                          Lihat meja {desk.code}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>

            <aside className="journey-stage-col" aria-label="Pemandu tahap aktif">
              <div className="journey-stage-card">
                <div className="journey-stage-head">
                  <span className="desk-step-code num-col">Meja {currentDesk.code} / 07</span>
                  <span className="desk-folder-tab">{currentDesk.folderTag}</span>
                </div>

                <div className="journey-stage-segments" aria-hidden="true">
                  {DESK_STEPS.map((desk, idx) => (
                    <span
                      key={desk.code}
                      className={`stage-segment${idx <= activeIndex ? " is-filled" : ""}${idx === activeIndex ? " is-current" : ""}`}
                    />
                  ))}
                </div>

                <SentraRobot
                  expression={journeyExpression}
                  stamp={currentDesk.stamp}
                  size="lg"
                  enable3D
                  interactive
                  greetingText={currentDesk.robotNote}
                />

                <div className="journey-stage-meta">
                  <strong>{currentDesk.name}</strong>
                  <p>{currentDesk.robotNote}</p>
                  <span className="stage-next-line">
                    {nextDesk ? `Berikutnya: ${nextDesk.name}` : "Langkah terakhir selesai"}
                  </span>
                </div>

                <div className="journey-stage-foot">
                  <Link href="/masuk" className="stage-login-link">
                    Masuk ke SENTRA
                  </Link>
                </div>
              </div>
            </aside>
          </div>

          {/* Contoh papan antrean loket dengan label Data contoh yang tegas */}
          <aside className="queue-board-light" aria-label="Contoh papan antrean loket">
            <div className="queue-board-head">
              <div>
                <strong>Contoh antrean loket</strong>
                <p className="queue-board-note-light">
                  Ilustrasi alur cap layanan TU, bukan data operasional sekolah.
                </p>
              </div>
              <span className="demo-ribbon-light">Data contoh</span>
            </div>
            <ul className="queue-board-inline">
              {QUEUE_BOARD_EXAMPLES.map(row => (
                <li key={row.ticket} className="queue-board-row-light">
                  <span className="queue-ticket-light num-col">{row.ticket}</span>
                  <span className="queue-service-light">{row.service}</span>
                  <span className={`tu-stamp is-stamp-${row.stamp.toLowerCase().replace(/\s+/g, "-")}`}>
                    {row.stamp}
                  </span>
                </li>
              ))}
            </ul>
          </aside>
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
                Masuk memakai akun sekolah lewat Humanis Insight untuk mengelola data murid, loket pembayaran, tunggakan, surat keluar, dan laporan pembiayaan.
              </p>
              <div className="sentra-hero-actions">
                <Link href="/masuk" className="button sentra-cta-primary">
                  Masuk ke SENTRA
                </Link>
              </div>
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
                  <span className="badge badge-warning">Pratinjau data demo</span>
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
    </div>
  );
}
