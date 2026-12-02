"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SentraRobot } from "@/components/robot/SentraRobot";
import type { RobotExpression, RobotStamp } from "@/components/robot/robot-types";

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
      "Kelola data murid kelas 10 sampai 12 jurusan TJKT dan MPLB, lengkap dengan impor berkas Excel serta catatan pindah atau lulus",
    highlights: ["Kelas 10 sampai 12", "Jurusan TJKT dan MPLB", "Impor berkas Excel"],
    stamp: null,
    expression: "wave",
    robotNote: "Menyapa dari meja data murid",
    folderTag: "Map Induk Murid",
  },
  {
    code: "02",
    name: "Tarif",
    summary:
      "Atur besaran pembiayaan Pangkal, SPP, dan Kegiatan menurut angkatan dan tingkat kelas tanpa mengubah tagihan yang sudah terbit",
    highlights: ["Uang Pangkal", "SPP bulanan", "Biaya Kegiatan per tahun"],
    stamp: null,
    expression: "point",
    robotNote: "Menunjuk rincian tarif per angkatan",
    folderTag: "Daftar Tarif Resmi",
  },
  {
    code: "03",
    name: "Tagihan",
    summary:
      "Terbitkan tagihan per angkatan dengan jadwal SPP Juli sampai Juni serta pratinjau jumlah tagihan sebelum disahkan",
    highlights: ["Jadwal SPP Juli sampai Juni", "Pratinjau nominal dulu", "Anti tagihan ganda"],
    stamp: null,
    expression: "point",
    robotNote: "Menyiapkan map berkas tagihan",
    folderTag: "Berkas Penagihan",
  },
  {
    code: "04",
    name: "Loket pembayaran",
    summary:
      "Catat pembayaran tunai atau transfer di loket agar tunggakan langsung berkurang dan kwitansi bernomor urut siap dicetak",
    highlights: ["Kwitansi bernomor urut", "Menutup tunggakan terlama", "Kontrol pembatalan Kepala TU"],
    stamp: "Diterima",
    expression: "celebrate",
    robotNote: "Merayakan kwitansi yang langsung tercatat",
    folderTag: "Loket & Kwitansi",
  },
  {
    code: "05",
    name: "Tunggakan",
    summary:
      "Pantau sisa tagihan setiap murid lintas tingkat sehingga tunggakan dari kelas 10 tetap tercatat sampai lunas di kelas 12",
    highlights: ["Tunggakan kelas 10 terbawa", "Grid SPP 12 bulan", "Urut dari sisa terbesar"],
    stamp: "Lunas",
    expression: "point",
    robotNote: "Menunjuk rincian sisa tagihan",
    folderTag: "Buku Tunggakan",
  },
  {
    code: "06",
    name: "Laporan",
    summary:
      "Susun rekap pembiayaan per bulan, per semester, dan per tahun lengkap dengan persentase capaian serta berkas Excel siap cetak",
    highlights: ["Bulanan, semester, tahunan", "Persentase capaian", "Unduh Excel multi-lembar"],
    stamp: null,
    expression: "think",
    robotNote: "Memeriksa angka lalu tersenyum saat rekap siap",
    folderTag: "Rekap Pembiayaan",
  },
  {
    code: "07",
    name: "Kepala Sekolah",
    summary:
      "Kirim ringkasan bulanan bebas biodata murid ke portal Humanis Insight agar Kepala Sekolah dapat meninjau dan memberi tanggapan",
    highlights: ["Terhubung Humanis Insight", "Ringkasan tanpa biodata murid", "Jejak tanggapan tersimpan"],
    stamp: "Tepat waktu",
    expression: "celebrate",
    robotNote: "Menampilkan cap Tepat waktu untuk laporan",
    folderTag: "Tinjauan Kepala Sekolah",
  },
];

const QUEUE_BOARD_EXAMPLES = [
  { ticket: "L-01", service: "Pembayaran SPP bulanan", stamp: "Diterima" as const },
  { ticket: "L-02", service: "Pelunasan kegiatan tahunan", stamp: "Lunas" as const },
  { ticket: "L-03", service: "Pengiriman laporan bulanan", stamp: "Tepat waktu" as const },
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

  // Meja 06/07: robot berpikir (think) lalu tersenyum (celebrate) saat animasi aktif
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

  // GSAP ScrollTrigger mengikuti 7 meja kerja (nonaktif saat prefers-reduced-motion;
  // saat reduced-motion aktif, indikator tahap tetap sinkron secara statis tanpa animasi)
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
    <div className="landing-shell journey-landing">
      {/* 1. Hero: Perjalanan Berkas TU */}
      <section id="beranda" className="journey-hero" aria-labelledby="hero-title">
        <div className="home-container journey-hero-grid">
          <div className="journey-hero-copy">
            <span className="journey-eyebrow">Tata Usaha SMK Tiara Nusa One</span>
            <h1 id="hero-title" className="journey-hero-title">
              Perjalanan Berkas Tata Usaha dari Meja ke Meja
            </h1>
            <p className="journey-hero-subtitle">
              Ikuti alur kerja harian mulai dari data murid, tarif, tagihan, loket pembayaran, tunggakan, laporan, hingga persetujuan Kepala Sekolah lewat Humanis Insight
            </p>
            <div className="journey-hero-actions">
              <Link
                href="/masuk"
                className="button journey-cta-primary"
                onMouseEnter={() => setCtaHovered(true)}
                onMouseLeave={() => setCtaHovered(false)}
                onFocus={() => setCtaHovered(true)}
                onBlur={() => setCtaHovered(false)}
              >
                Masuk ke SENTRA
              </Link>
              <a href="#ringkasan-akhir" className="button button-secondary journey-skip-btn">
                Lompati perjalanan
              </a>
            </div>
          </div>

          <div className="journey-hero-visual">
            <div className="journey-robot-panel">
              <SentraRobot
                expression="wave"
                size="lg"
                enable3D
                interactive
                pointAtCta={ctaHovered}
                greetingText="Halo, gulir ke bawah untuk melihat tujuh meja kerja TU"
              />
              <p className="journey-robot-caption">
                Ketuk pemandu untuk sapaan singkat, lalu gulir untuk memulai perjalanan berkas
              </p>
            </div>

            <aside className="queue-board" aria-label="Papan antrean loket contoh">
              <div className="queue-board-head">
                <strong>Papan antrean loket</strong>
                <span className="demo-ribbon">Data contoh</span>
              </div>
              <ul className="queue-board-list">
                {QUEUE_BOARD_EXAMPLES.map(row => (
                  <li key={row.ticket} className="queue-board-row">
                    <span className="queue-ticket num-col">{row.ticket}</span>
                    <span className="queue-service">{row.service}</span>
                    <span className={`tu-stamp is-stamp-${row.stamp.toLowerCase().replace(/\s+/g, "-")}`}>
                      {row.stamp}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="queue-board-note">
                Contoh ilustrasi alur loket, bukan data operasional sekolah
              </p>
            </aside>
          </div>
        </div>
      </section>

      {/* 2. Perjalanan Tujuh Meja Kerja TU */}
      <section
        id="perjalanan"
        ref={journeyRef}
        className="journey-section"
        aria-labelledby="journey-heading"
      >
        <div className="home-container">
          <div className="journey-section-head">
            <div>
              <h2 id="journey-heading">Tujuh meja kerja Tata Usaha</h2>
              <p className="sub-meta-line">
                Setiap berkas melewati tujuh tahap tertata yang tetap terbaca jelas di semua perangkat
              </p>
            </div>
            <a href="#ringkasan-akhir" className="text-link journey-skip-inline">
              Lompati perjalanan
            </a>
          </div>

          {/* Bilah indikator tahap sticky */}
          <div className="journey-progress-bar" role="region" aria-label="Indikator tahap perjalanan">
            <div className="journey-progress-status">
              <strong className="num-col">Meja {currentDesk.code} / 07</strong>
              <span className="journey-progress-name">{currentDesk.name}</span>
              <span className="journey-progress-next">
                {nextDesk ? `Berikutnya: ${nextDesk.name}` : "Tahap akhir: Siap masuk ke SENTRA"}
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

          <div className="journey-grid">
            <ol className="journey-desks-list">
              {DESK_STEPS.map((desk, idx) => {
                const isActive = idx === activeIndex;
                const nextStepName = DESK_STEPS[idx + 1]?.name;
                return (
                  <li
                    key={desk.code}
                    id={`meja-${desk.code}`}
                    data-desk-index={idx}
                    className={`desk-card${isActive ? " is-active" : ""}`}
                  >
                    <div className="desk-card-top">
                      <span className="desk-folder-tab">{desk.folderTag}</span>
                      <span className="desk-step-code num-col">Meja {desk.code} / 07</span>
                    </div>

                    <div className="desk-card-head">
                      <h3>{desk.name}</h3>
                      {desk.stamp ? (
                        <span
                          className={`tu-stamp is-stamp-${desk.stamp.toLowerCase().replace(/\s+/g, "-")}`}
                        >
                          {desk.stamp}
                        </span>
                      ) : null}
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
                        Fokuskan meja {desk.code}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Panggung pemandu robot sticky */}
            <aside className="journey-stage-col" aria-label="Pemandu berkas">
              <div className="journey-stage-card">
                <div className="journey-stage-head">
                  <span className="desk-step-code num-col">Meja {currentDesk.code} / 07</span>
                  <span className="desk-folder-tab">{currentDesk.folderTag}</span>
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
                  <span className="muted">
                    {nextDesk ? `Berikutnya: ${nextDesk.name}` : "Langkah terakhir selesai"}
                  </span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* 3. Ringkasan Akhir & Ajakan Masuk */}
      <section id="ringkasan-akhir" className="journey-summary-section" aria-labelledby="summary-title">
        <div className="home-container">
          <div className="journey-summary-card">
            <div className="journey-summary-head">
              <div>
                <span className="journey-eyebrow">Siap dipakai setiap hari</span>
                <h2 id="summary-title">Satu ruang kerja untuk Staff TU dan Kepala TU</h2>
                <p className="sub-meta-line">
                  Masuk memakai akun sekolah lewat Humanis Insight untuk mengelola data murid, loket pembayaran, tunggakan, surat keluar, dan laporan pembiayaan
                </p>
              </div>
              <Link href="/masuk" className="button journey-cta-primary">
                Masuk ke SENTRA
              </Link>
            </div>

            <div className="journey-benefits-grid">
              <article className="journey-benefit-item">
                <h3>Administrasi lebih rapi</h3>
                <p>Data murid, tarif per angkatan, dan tagihan SPP Juli sampai Juni tersimpan dalam satu struktur</p>
              </article>
              <article className="journey-benefit-item">
                <h3>Proses kerja lebih cepat</h3>
                <p>Pembayaran di loket langsung mengurangi tunggakan dan menerbitkan nomor kwitansi otomatis</p>
              </article>
              <article className="journey-benefit-item">
                <h3>Jejak keputusan lebih jelas</h3>
                <p>Ringkasan bulanan dikirim ke Kepala Sekolah di Humanis Insight beserta catatan tanggapan</p>
              </article>
            </div>

            {showDevPreview ? (
              <div className="module-preview" aria-label="Pratinjau modul lokal">
                <div className="module-preview-heading">
                  <div>
                    <span className="badge badge-warning">Pratinjau data demo</span>
                    <p>
                      Tampilan lokal memakai data contoh, bukan data sekolah, dengan semua aksi dinonaktifkan
                    </p>
                  </div>
                  <Link className="button button-secondary button-sm" href="/preview/dashboard">
                    Buka pratinjau beranda
                  </Link>
                </div>

                <div className="module-preview-strip">
                  <div className="module-preview-item">
                    <strong>Surat keluar</strong>
                    <p>Draf, pengajuan, dan riwayat pemeriksaan</p>
                    <Link href="/preview/surat-keluar">Lihat contoh surat</Link>
                  </div>
                  <div className="module-preview-item">
                    <strong>Laporan</strong>
                    <p>Ringkasan pembiayaan, versi laporan, dan keputusan</p>
                    <Link href="/preview/laporan">Lihat contoh laporan</Link>
                  </div>
                  <div className="module-preview-item">
                    <strong>Keuangan siswa</strong>
                    <p>Tagihan Pangkal, SPP, Kegiatan, dan kwitansi loket</p>
                    <Link href="/preview/keuangan">Lihat contoh keuangan</Link>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
