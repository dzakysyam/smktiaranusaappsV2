"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ClipboardCheck,
  Download,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import ActivityRibbon from "@/components/bits/activity-ribbon";
import { escapeCsvCell, RIASEC_META, type RiasecCode } from "@/lib/riasec-instrument";
import type { BkDashboardData } from "@/lib/repository";

const CODES: readonly RiasecCode[] = ["R", "I", "A", "S", "E", "C"];

const AVATAR_TONES = [
  { bg: "#e3f3ea", fg: "#145937" },
  { bg: "#e6eef8", fg: "#1c4a82" },
  { bg: "#faeedb", fg: "#824f10" },
  { bg: "#f4e6f2", fg: "#6e2a62" },
  { bg: "#e3f4f2", fg: "#135d56" },
];

function useCountUp(target: number, durationMs = 520) {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const startVal = prevRef.current;
    prevRef.current = target;
    if (startVal === target) {
      setDisplay(target);
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setDisplay(target);
      return;
    }

    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(startVal + (target - startVal) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return display;
}

function getInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? "")
      .join("") || "SW"
  );
}

export function BkDashboardClient({
  initialData,
  canSubmit,
  canManageMaster,
  canViewDetails = true,
  canExportCsv = true,
}: {
  initialData: BkDashboardData;
  canSubmit: boolean;
  canManageMaster: boolean;
  canViewDetails?: boolean;
  canExportCsv?: boolean;
}) {
  const [data, setData] = useState<BkDashboardData>(initialData);
  const [selectedPeriod, setSelectedPeriod] = useState(initialData.periodLabel);
  const [selectedClass, setSelectedClass] = useState("");
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<string>("ALL");
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);
  const [loadingFilter, setLoadingFilter] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [csvNote, setCsvNote] = useState<string | null>(null);

  const animTotal = useCountUp(data.totalSiswa);
  const animSudah = useCountUp(data.sudahAsesmen);
  const animBelum = useCountUp(data.belumAsesmen);
  const animKelas = useCountUp(data.availableClasses.length);

  async function refreshFilter(nextPeriod: string, nextClass: string) {
    setLoadingFilter(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams();
      if (nextPeriod) qs.set("periode", nextPeriod);
      if (nextClass) qs.set("kelas", nextClass);
      const res = await fetch(`/api/v1/assessments?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal memuat data");
      const body = (await res.json()) as { data?: BkDashboardData };
      if (body.data) setData(body.data);
    } catch {
      setErrorMsg("Gagal memperbarui data filter. Coba muat ulang halaman.");
    } finally {
      setLoadingFilter(false);
    }
  }

  const filteredAssessments = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.assessments.filter((r) => {
      if (filterType !== "ALL" && r.dominant !== filterType) return false;
      if (!q) return true;
      return (
        r.nama.toLowerCase().includes(q) ||
        r.nis.toLowerCase().includes(q) ||
        r.kelas.toLowerCase().includes(q) ||
        r.hollandCode.toLowerCase().includes(q)
      );
    });
  }, [data.assessments, query, filterType]);

  const topHolland = useMemo(() => {
    let best: RiasecCode | null = null;
    let bestCount = 0;
    for (const c of CODES) {
      const n = data.typeCounts[c] ?? 0;
      if (n > bestCount) {
        bestCount = n;
        best = c;
      }
    }
    return best ? { code: best, count: bestCount, meta: RIASEC_META[best] } : null;
  }, [data.typeCounts]);

  function handleExportCsv() {
    const headers = [
      "Periode",
      "NIS",
      "Nama Siswa",
      "Kelas",
      "JK",
      "Kode Holland",
      "Tipe Dominan",
      "R",
      "I",
      "A",
      "S",
      "E",
      "C",
      "Bakat Utama",
      "Tanggal",
    ];
    const rows = filteredAssessments.map((r) => [
      r.periodLabel,
      r.nis,
      r.nama,
      r.kelas,
      r.jenisKelamin,
      r.hollandCode,
      RIASEC_META[r.dominant].name,
      r.riasecScores.R,
      r.riasecScores.I,
      r.riasecScores.A,
      r.riasecScores.S,
      r.riasecScores.E,
      r.riasecScores.C,
      r.topTalents.join(" | "),
      new Date(r.createdAt).toLocaleString("id-ID"),
    ]);
    const csv = [headers, ...rows]
      .map((line) => line.map((cell) => escapeCsvCell(cell)).join(","))
      .join("\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `riasec-${selectedPeriod.replace("/", "-")}${selectedClass ? `-${selectedClass.replace(/\s+/g, "_")}` : ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setCsvNote(
      filteredAssessments.length > 0
        ? `Berhasil mengunduh ${filteredAssessments.length} data asesmen CSV.`
        : "Berkas CSV template (0 data pada filter aktif) berhasil diunduh.",
    );
    window.setTimeout(() => setCsvNote(null), 4000);
  }

  const belumPct =
    data.totalSiswa > 0 ? Math.round((data.belumAsesmen / data.totalSiswa) * 1000) / 10 : 0;

  // Semi-circle Fernly gauge geometry (r = 92, half circumference = PI * 92 ~= 289.03)
  const gaugeRadius = 92;
  const semiArc = Math.PI * gaugeRadius;
  const filledArc = (Math.min(100, Math.max(0, data.participationPct)) / 100) * semiArc;

  const visibleBars = data.classProgress.slice(0, 7);

  return (
    <div className="space-y-5">
      {/* Bar Filter & Tombol Aksi bergaya Fernly */}
      <section className="fy-card flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="bk-periode"
              className="block text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: "var(--fy-muted)" }}
            >
              Periode Asesmen
            </label>
            <select
              id="bk-periode"
              value={selectedPeriod}
              onChange={(e) => {
                setSelectedPeriod(e.target.value);
                void refreshFilter(e.target.value, selectedClass);
              }}
              className="mt-1.5 min-h-[42px] rounded-full border px-4 text-sm font-semibold outline-none"
              style={{
                borderColor: "var(--fy-line-2)",
                backgroundColor: "var(--fy-soft)",
                color: "var(--fy-ink)",
              }}
            >
              {data.availablePeriods.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="bk-kelas"
              className="block text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: "var(--fy-muted)" }}
            >
              Filter Kelas
            </label>
            <select
              id="bk-kelas"
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                void refreshFilter(selectedPeriod, e.target.value);
              }}
              className="mt-1.5 min-h-[42px] min-w-[164px] rounded-full border px-4 text-sm font-semibold outline-none"
              style={{
                borderColor: "var(--fy-line-2)",
                backgroundColor: "var(--fy-soft)",
                color: "var(--fy-ink)",
              }}
            >
              <option value="">Semua kelas</option>
              {data.availableClasses.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          {loadingFilter ? (
            <span className="pb-2.5 text-xs font-semibold text-[#1D7347]">Memperbarui...</span>
          ) : null}
          {data.isDemo ? (
            <span className="inline-flex min-h-[34px] items-center rounded-full border border-amber-300 bg-amber-100 px-3 text-xs font-bold text-amber-900">
              Data Uji
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canManageMaster ? (
            <Link href="/bk/master" className="fy-ghost no-underline">
              <Users size={16} aria-hidden="true" />
              <span>Master Siswa</span>
            </Link>
          ) : null}
          {canExportCsv ? (
            <button
              type="button"
              onClick={handleExportCsv}
              className="fy-primary"
            >
              <Download size={16} aria-hidden="true" />
              <span>Unduh CSV ({filteredAssessments.length})</span>
            </button>
          ) : null}
        </div>
      </section>

      {csvNote ? (
        <div
          role="status"
          className="rounded-2xl border border-[#b7e4c7] bg-[#eef7f1] px-4 py-3 text-xs font-semibold text-[#145534]"
        >
          {csvNote}
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#fecdca] bg-[#fef3f2] p-4 text-sm font-medium text-[#b42318]"
        >
          {errorMsg}
        </div>
      ) : null}

      {/* 1. Kartu Metrik Fernly (Hero Forest Card + 3 Calm Cards) */}
      <section
        aria-label="Ringkasan partisipasi asesmen"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* Hero Card: Total Siswa */}
        <article className="fy-hero flex flex-col justify-between p-5">
          <div className="relative z-10 flex items-center justify-between gap-2">
            <p className="text-[15px] font-medium text-white/95">Total Siswa</p>
            <Link
              href="/bk/master"
              aria-label="Kelola Master Siswa"
              className="fy-arrow-btn bg-white text-[#0f4f2f] shadow-sm"
            >
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <p className="tabular relative z-10 mt-3 text-[42px] font-semibold leading-none tracking-[-0.04em] text-white">
            {animTotal}
          </p>
          <div className="relative z-10 mt-4 flex items-center gap-2">
            <span className="inline-flex items-center rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white">
              {selectedClass || "Aktif"}
            </span>
            <span className="truncate text-xs text-white/80">
              {selectedClass ? `Populasi kelas ${selectedClass}` : "Populasi siswa unik periode aktif"}
            </span>
          </div>
        </article>

        {/* Card 2: Sudah Asesmen */}
        <article className="fy-card fy-card-interactive flex flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[15px] font-medium" style={{ color: "var(--fy-ink)" }}>
              Sudah Asesmen
            </p>
            <a
              href="#daftar-hasil"
              aria-label="Lihat daftar hasil asesmen"
              className="fy-arrow-btn border"
              style={{ borderColor: "var(--fy-line-2)", color: "var(--fy-ink)" }}
            >
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          </div>
          <p
            className="tabular mt-3 text-[42px] font-semibold leading-none tracking-[-0.04em]"
            style={{ color: "var(--fy-ink)" }}
          >
            {animSudah}
          </p>
          <div className="mt-4 flex items-center gap-2">
            <span
              className="tabular inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold"
              style={{ backgroundColor: "var(--fy-badge-bg)", color: "var(--fy-badge-fg)" }}
            >
              {data.participationPct}%
            </span>
            <span className="truncate text-xs" style={{ color: "var(--fy-muted)" }}>
              dari total siswa aktif
            </span>
          </div>
        </article>

        {/* Card 3: Belum Asesmen */}
        <article className="fy-card fy-card-interactive flex flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[15px] font-medium" style={{ color: "var(--fy-ink)" }}>
              Belum Asesmen
            </p>
            <a
              href="#prioritas-kelas"
              aria-label="Lihat prioritas kelas belum asesmen"
              className="fy-arrow-btn border"
              style={{ borderColor: "var(--fy-line-2)", color: "var(--fy-ink)" }}
            >
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          </div>
          <p
            className="tabular mt-3 text-[42px] font-semibold leading-none tracking-[-0.04em]"
            style={{ color: "var(--fy-ink)" }}
          >
            {animBelum}
          </p>
          <div className="mt-4 flex items-center gap-2">
            <span
              className="tabular inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold"
              style={{ backgroundColor: "var(--fy-warn-bg)", color: "var(--fy-warn-fg)" }}
            >
              {belumPct}%
            </span>
            <span className="truncate text-xs" style={{ color: "var(--fy-muted)" }}>
              {data.totalSiswa > 0 ? "perlu tindak lanjut BK" : "Tambahkan di Master Siswa"}
            </span>
          </div>
        </article>

        {/* Card 4: Kelas Terpantau */}
        <article className="fy-card fy-card-interactive flex flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[15px] font-medium" style={{ color: "var(--fy-ink)" }}>
              Kelas Terpantau
            </p>
            {canSubmit && (
              <Link
                href="/asesmen"
                aria-label="Buka form asesmen"
                className="fy-arrow-btn border"
                style={{ borderColor: "var(--fy-line-2)", color: "var(--fy-ink)" }}
              >
                <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            )}
          </div>
          <p
            className="tabular mt-3 text-[42px] font-semibold leading-none tracking-[-0.04em]"
            style={{ color: "var(--fy-ink)" }}
          >
            {animKelas}
          </p>
          <div className="mt-4 flex items-center gap-2">
            <span
              className="tabular inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold"
              style={{ backgroundColor: "var(--fy-soft)", color: "var(--fy-ink-2)" }}
            >
              {data.periodLabel}
            </span>
            <span className="truncate text-xs" style={{ color: "var(--fy-muted)" }}>
              Periode ajaran berjalan
            </span>
          </div>
        </article>
      </section>

      {/* 2. Fernly Middle Analytics Grid: Bar Chart (% Belum per Kelas) + Semi-Circle Gauge */}
      <section id="prioritas-kelas" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Persentase Belum Asesmen per Kelas (Fernly Rounded Pill Bar Chart + Detail List) */}
        <div className="fy-card p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-semibold tracking-tight" style={{ color: "var(--fy-ink)" }}>
                Persentase Belum Asesmen per Kelas
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: "var(--fy-muted)" }}>
                Prioritas kelas yang paling banyak belum menyelesaikan asesmen RIASEC.
              </p>
            </div>
            <span
              className="rounded-full px-3 py-1 text-[11px] font-semibold"
              style={{ backgroundColor: "var(--fy-soft)", color: "var(--fy-ink-2)" }}
            >
              {data.classProgress.length} kelas
            </span>
          </div>

          {data.classProgress.length === 0 ? (
            <div
              className="fy-hatch mt-6 rounded-2xl border border-dashed p-7 text-center"
              style={{ borderColor: "var(--fy-line-2)" }}
            >
              <p className="text-sm font-semibold" style={{ color: "var(--fy-ink)" }}>
                Belum ada data populasi kelas pada periode {selectedPeriod}
              </p>
              <p className="mt-1 text-xs" style={{ color: "var(--fy-muted)" }}>
                Tambahkan siswa di menu Master Siswa atau tunggu pengisian siswa melalui SSO Humanis Insight.
              </p>
            </div>
          ) : (
            <>
              {/* Fernly Capsule Bar Chart */}
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-7">
                {visibleBars.map((row, idx) => {
                  const pct = Math.min(100, Math.max(0, row.persenBelum));
                  const barHeight = pct === 0 ? 18 : Math.max(24, pct);
                  const isHovered = hoveredBar === idx;
                  const isComplete = pct === 0;
                  return (
                    <button
                      key={row.kelas}
                      type="button"
                      onMouseEnter={() => setHoveredBar(idx)}
                      onMouseLeave={() => setHoveredBar(null)}
                      onFocus={() => setHoveredBar(idx)}
                      onBlur={() => setHoveredBar(null)}
                      onClick={() => {
                        setSelectedClass(row.kelas);
                        void refreshFilter(selectedPeriod, row.kelas);
                      }}
                      className="group relative flex flex-col items-center text-center focus:outline-none"
                    >
                      {/* Floating Fernly tooltip bubble */}
                      <div
                        className={`pointer-events-none mb-2 flex flex-col items-center transition-all duration-150 ${
                          isHovered ? "translate-y-0 opacity-100" : "translate-y-1 opacity-75"
                        }`}
                      >
                        <span
                          className="tabular whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold shadow-xs"
                          style={{
                            backgroundColor: isHovered ? "var(--fy-accent)" : "var(--fy-card)",
                            borderColor: isHovered ? "var(--fy-accent)" : "var(--fy-line-2)",
                            color: isHovered ? "#ffffff" : "var(--fy-ink)",
                          }}
                        >
                          {pct}%
                        </span>
                        <span
                          className="h-2 w-px"
                          style={{ backgroundColor: isHovered ? "var(--fy-accent)" : "var(--fy-line-2)" }}
                        />
                      </div>

                      {/* Capsule Track */}
                      <div
                        className="fy-hatch relative flex h-[132px] w-full max-w-[48px] items-end overflow-hidden rounded-full border p-0.5"
                        style={{ borderColor: "var(--fy-line)" }}
                      >
                        <div
                          className="w-full rounded-full transition-all duration-500 ease-out"
                          style={{
                            height: `${barHeight}%`,
                            background: isComplete
                              ? "linear-gradient(180deg, #32a86b 0%, #1d7347 100%)"
                              : pct >= 50
                                ? "linear-gradient(180deg, #c7623e 0%, #9a4a2e 100%)"
                                : "linear-gradient(180deg, #278856 0%, #165e3a 100%)",
                          }}
                        />
                      </div>

                      <span
                        className="mt-2.5 max-w-full truncate text-[11px] font-semibold"
                        style={{ color: "var(--fy-ink-2)" }}
                        title={row.kelas}
                      >
                        {row.kelas}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Detail per kelas yang mudah dibaca (termasuk jika > 7 kelas) */}
              <div
                className="mt-5 divide-y border-t pt-3"
                style={{ borderColor: "var(--fy-line)" }}
                role="list"
                aria-label="Rincian persentase belum asesmen tiap kelas"
              >
                {data.classProgress.map((row) => (
                  <div
                    key={row.kelas}
                    role="listitem"
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                  >
                    <span className="font-semibold" style={{ color: "var(--fy-ink)" }}>
                      {row.kelas}
                    </span>
                    <span className="tabular" style={{ color: "var(--fy-muted)" }}>
                      {row.belumAsesmen} dari {row.totalSiswa} siswa belum mengisi ({row.persenBelum}%)
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Right: Fernly Semi-Circle Gauge (Komposisi Status Pengisian) */}
        <div className="fy-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-5">
          <div>
            <h2 className="text-[17px] font-semibold tracking-tight" style={{ color: "var(--fy-ink)" }}>
              Komposisi Status Pengisian
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--fy-muted)" }}>
              Perbandingan siswa sudah mengisi terhadap total populasi aktif.
            </p>
          </div>

          <div className="my-4 flex flex-col items-center">
            <svg
              viewBox="0 0 240 138"
              className="w-full max-w-[260px]"
              role="img"
              aria-label={`Sudah asesmen ${data.participationPct} persen, ${data.sudahAsesmen} dari ${data.totalSiswa} siswa`}
            >
              <defs>
                <pattern
                  id="fy-gauge-hatch"
                  width="8"
                  height="8"
                  patternTransform="rotate(45 0 0)"
                  patternUnits="userSpaceOnUse"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke="currentColor"
                    strokeOpacity="0.16"
                    strokeWidth="3"
                  />
                </pattern>
                <linearGradient id="fy-gauge-fill" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#124a2d" />
                  <stop offset="60%" stopColor="#1d7347" />
                  <stop offset="100%" stopColor="#38a169" />
                </linearGradient>
              </defs>

              {/* Base hatched arc */}
              <path
                d="M 28 118 A 92 92 0 0 1 212 118"
                fill="none"
                stroke="url(#fy-gauge-hatch)"
                strokeWidth="20"
                strokeLinecap="round"
              />
              {/* Soft track outline */}
              <path
                d="M 28 118 A 92 92 0 0 1 212 118"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.06"
                strokeWidth="20"
                strokeLinecap="round"
              />
              {/* Active forest green progress arc */}
              <path
                d="M 28 118 A 92 92 0 0 1 212 118"
                fill="none"
                stroke="url(#fy-gauge-fill)"
                strokeWidth="20"
                strokeLinecap="round"
                strokeDasharray={`${filledArc.toFixed(1)} ${semiArc.toFixed(1)}`}
                style={{ transition: "stroke-dasharray 0.65s cubic-bezier(0.22, 1, 0.36, 1)" }}
              />

              <text
                x="120"
                y="98"
                textAnchor="middle"
                className="tabular text-[34px] font-bold"
                style={{ fill: "var(--fy-ink)" }}
              >
                {data.participationPct}%
              </text>
              <text
                x="120"
                y="118"
                textAnchor="middle"
                className="text-[11px] font-medium"
                style={{ fill: "var(--fy-muted)" }}
              >
                Siswa Sudah Mengisi
              </text>
            </svg>
          </div>

          <dl className="grid grid-cols-3 gap-2 pt-2 text-center">
            <div
              className="rounded-2xl px-2.5 py-2.5"
              style={{ backgroundColor: "var(--fy-badge-bg)" }}
            >
              <dt className="text-[11px] font-medium" style={{ color: "var(--fy-badge-fg)" }}>
                Sudah
              </dt>
              <dd
                className="tabular mt-0.5 text-base font-bold"
                style={{ color: "var(--fy-badge-fg)" }}
              >
                {data.sudahAsesmen}
              </dd>
            </div>
            <div
              className="rounded-2xl px-2.5 py-2.5"
              style={{ backgroundColor: "var(--fy-warn-bg)" }}
            >
              <dt className="text-[11px] font-medium" style={{ color: "var(--fy-warn-fg)" }}>
                Belum
              </dt>
              <dd
                className="tabular mt-0.5 text-base font-bold"
                style={{ color: "var(--fy-warn-fg)" }}
              >
                {data.belumAsesmen}
              </dd>
            </div>
            <div
              className="rounded-2xl px-2.5 py-2.5"
              style={{ backgroundColor: "var(--fy-soft)" }}
            >
              <dt className="text-[11px] font-medium" style={{ color: "var(--fy-muted)" }}>
                Total
              </dt>
              <dd className="tabular mt-0.5 text-base font-bold" style={{ color: "var(--fy-ink)" }}>
                {data.totalSiswa}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* 3. Pengisian Terbaru / Catatan Privasi Ringkasan (8 cols) + Fernly Swirl Card (4 cols) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="fy-card p-5 sm:p-6 lg:col-span-8">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-semibold tracking-tight" style={{ color: "var(--fy-ink)" }}>
                {canViewDetails ? "Pengisian Terbaru" : "Akses Ringkasan Kepala Sekolah"}
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: "var(--fy-muted)" }}>
                {canViewDetails
                  ? "Lima siswa terakhir yang menyelesaikan asesmen RIASEC."
                  : "Akses bawaan menampilkan rekap agregat sekolah & kelas tanpa rincian jawaban individu."}
              </p>
            </div>
            {canViewDetails ? (
              <span
                className="tabular rounded-full px-3 py-1 text-[11px] font-semibold"
                style={{ backgroundColor: "var(--fy-soft)", color: "var(--fy-ink-2)" }}
              >
                {data.recentAssessments.length} terbaru
              </span>
            ) : (
              <span
                className="rounded-full px-3 py-1 text-[11px] font-semibold"
                style={{ backgroundColor: "var(--fy-soft)", color: "var(--fy-ink-2)" }}
              >
                Ringkasan Saja
              </span>
            )}
          </div>

          {!canViewDetails ? (
            <div
              className="fy-hatch mt-5 rounded-2xl border border-dashed p-6 text-sm leading-relaxed"
              style={{ borderColor: "var(--fy-line-2)", color: "var(--fy-muted)" }}
            >
              <p className="font-semibold" style={{ color: "var(--fy-ink)" }}>
                Privasi Jawaban Individu Terlindungi
              </p>
              <p className="mt-1.5 text-xs leading-relaxed">
                Sesuai aturan privasi layanan Bimbingan dan Konseling, jawaban individu siswa dan ekspor CSV hanya dibuka untuk Guru BK berwenang. Anda tetap dapat memantau tingkat partisipasi tiap kelas dan distribusi tipe Holland secara menyeluruh di halaman ini.
              </p>
            </div>
          ) : data.recentAssessments.length === 0 ? (
            <div
              className="fy-hatch mt-5 rounded-2xl border border-dashed p-6 text-center text-sm"
              style={{ borderColor: "var(--fy-line-2)", color: "var(--fy-muted)" }}
            >
              Belum ada pengisian terbaru pada filter aktif.
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {data.recentAssessments.map((r, i) => {
                const tone = AVATAR_TONES[i % AVATAR_TONES.length]!;
                return (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 transition"
                    style={{
                      borderColor: "var(--fy-line)",
                      backgroundColor: "var(--fy-surface)",
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                        style={{ backgroundColor: tone.bg, color: tone.fg }}
                      >
                        {getInitials(r.nama)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold" style={{ color: "var(--fy-ink)" }}>
                          {r.nama}
                        </p>
                        <p className="tabular truncate text-xs" style={{ color: "var(--fy-muted)" }}>
                          {r.kelas} · NIS {r.nis} · {new Date(r.createdAt).toLocaleDateString("id-ID")}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="tabular rounded-full bg-[#FFE4A3] px-2.5 py-1 text-xs font-bold text-[#4A3400]">
                        {r.hollandCode}
                      </span>
                      <Link
                        href={`/bk/siswa/${encodeURIComponent(r.id)}`}
                        className="inline-flex min-h-[36px] items-center rounded-full border px-3.5 text-xs font-semibold transition hover:border-[#1D7347]"
                        style={{
                          borderColor: "var(--fy-line-2)",
                          backgroundColor: "var(--fy-card)",
                          color: "var(--fy-ink)",
                        }}
                      >
                        Detail siswa
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Fernly Swirl Card: Ringkasan Dominan & Aksi Cepat */}
        <aside className="fy-swirl flex flex-col justify-between p-5 sm:p-6 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[11px] font-semibold text-[#A5F5C7]">
                <span className="sso-pulse-dot" aria-hidden="true" />
                SSO OIDC Sinkron
              </span>
              <Sparkles size={17} className="text-white/75" aria-hidden="true" />
            </div>

            <p className="mt-5 text-xs font-medium uppercase tracking-wider text-white/70">
              Kecenderungan Terbanyak
            </p>
            {topHolland ? (
              <div className="mt-2">
                <p className="text-2xl font-bold tracking-tight text-white">
                  {topHolland.code} · {topHolland.meta.name}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-white/75">
                  {topHolland.count} siswa dominan pada tipe {topHolland.meta.short} periode {data.periodLabel}.
                </p>
              </div>
            ) : (
              <div className="mt-2">
                <p className="text-xl font-bold tracking-tight text-white">Menunggu Responden</p>
                <p className="mt-1 text-xs leading-relaxed text-white/75">
                  Distribusi minat karier siswa akan tampil otomatis begitu asesmen pertama masuk.
                </p>
              </div>
            )}
          </div>

          <div className="mt-6 space-y-2 border-t border-white/15 pt-4">
            {canSubmit && (
              <Link
                href="/asesmen"
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-[#0f4f2f] transition hover:bg-[#eef7f1]"
              >
                <ClipboardCheck size={15} aria-hidden="true" />
                <span>Buka Halaman Asesmen</span>
              </Link>
            )}
            {canManageMaster ? (
              <Link
                href="/bk/master"
                className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-white/8 px-4 text-xs font-semibold text-white transition hover:bg-white/15"
              >
                <Users size={15} aria-hidden="true" />
                <span>Kelola Populasi Master Siswa</span>
              </Link>
            ) : null}
          </div>
        </aside>
      </section>

      {/* 4. Sebaran 6 Tipe Holland (ActivityRibbon + Interactive Filter Pills) */}
      <section className="space-y-4">
        <div className="fy-card overflow-hidden p-4 sm:p-5">
          <ActivityRibbon
            label="Sebaran Enam Tipe Minat Holland (R-I-A-S-E-C)"
            unit="siswa"
            color="#1D7347"
            height={126}
            strokeWidth={2.25}
            rounded
            showGrid
            showDelta
            showRange
            data={CODES.map((code) => ({
              label: `${code} · ${RIASEC_META[code].short}`,
              value: data.typeCounts[code] ?? 0,
            }))}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CODES.map((code) => {
            const active = filterType === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => setFilterType(active ? "ALL" : code)}
                className={`fy-card fy-card-interactive p-4 text-left ${
                  active ? "ring-2 ring-[#1D7347]" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-xs font-bold text-white"
                    style={{ backgroundColor: RIASEC_META[code].color }}
                  >
                    {code}
                  </span>
                  <span
                    className="tabular text-2xl font-bold"
                    style={{ color: "var(--fy-ink)" }}
                  >
                    {data.typeCounts[code] ?? 0}
                  </span>
                </div>
                <p
                  className="mt-2.5 truncate text-xs font-semibold"
                  style={{ color: "var(--fy-muted)" }}
                >
                  {RIASEC_META[code].short}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Pencarian, Filter Tipe & Daftar Hasil Lengkap (hanya untuk BK berwenang) */}
      {canViewDetails ? (
      <section id="daftar-hasil" className="fy-card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              size={16}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
              style={{ color: "var(--fy-muted)" }}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, NIS, kelas, atau kode Holland..."
              aria-label="Cari hasil asesmen siswa"
              className="min-h-[44px] w-full rounded-full border pl-10 pr-4 text-sm outline-none"
              style={{
                borderColor: "var(--fy-line-2)",
                backgroundColor: "var(--fy-soft)",
                color: "var(--fy-ink)",
              }}
            />
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            aria-label="Filter tipe dominan"
            className="min-h-[44px] rounded-full border px-4 text-sm font-medium outline-none"
            style={{
              borderColor: "var(--fy-line-2)",
              backgroundColor: "var(--fy-soft)",
              color: "var(--fy-ink)",
            }}
          >
            <option value="ALL">Semua tipe dominan ({data.assessments.length})</option>
            {CODES.map((code) => (
              <option key={code} value={code}>
                {code} · {RIASEC_META[code].short} ({data.typeCounts[code] ?? 0})
              </option>
            ))}
          </select>
        </div>

        {filteredAssessments.length === 0 ? (
          <div
            className="fy-hatch mt-5 rounded-2xl border border-dashed p-8 text-center"
            style={{ borderColor: "var(--fy-line-2)" }}
          >
            <p className="text-sm font-semibold" style={{ color: "var(--fy-ink)" }}>
              {data.assessments.length === 0
                ? "Belum ada data asesmen pada periode ini"
                : "Pencarian tidak menemukan hasil"}
            </p>
            <p className="mt-1 text-xs" style={{ color: "var(--fy-muted)" }}>
              {data.assessments.length === 0
                ? "Siswa dapat langsung masuk lewat Humanis Insight atau beranda RIASEC untuk mengisi asesmen."
                : "Ubah kata kunci pencarian atau reset filter tipe dominan."}
            </p>
          </div>
        ) : (
          <>
            {/* Ringkasan Mobile Card */}
            <div className="mt-4 space-y-3 md:hidden">
              {filteredAssessments.map((r) => (
                <article
                  key={r.id}
                  className="rounded-2xl border p-4 text-sm"
                  style={{
                    borderColor: "var(--fy-line)",
                    backgroundColor: "var(--fy-surface)",
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold" style={{ color: "var(--fy-ink)" }}>
                        {r.nama}
                      </p>
                      <p className="tabular text-xs" style={{ color: "var(--fy-muted)" }}>
                        NIS {r.nis} · {r.kelas}
                      </p>
                    </div>
                    <span className="tabular rounded-full bg-[#FFE4A3] px-2.5 py-0.5 text-xs font-bold text-[#4A3400]">
                      {r.hollandCode}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1D7347]">
                      {RIASEC_META[r.dominant].name}
                    </span>
                    <Link
                      href={`/bk/siswa/${encodeURIComponent(r.id)}`}
                      className="font-semibold text-[#1D7347] underline"
                    >
                      Lihat detail
                    </Link>
                  </div>
                </article>
              ))}
            </div>

            {/* Tabel Desktop */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr
                    className="border-b text-xs font-semibold"
                    style={{ borderColor: "var(--fy-line)", color: "var(--fy-muted)" }}
                  >
                    <th className="py-3 pr-3">NIS</th>
                    <th className="py-3 pr-3">Nama Siswa</th>
                    <th className="py-3 pr-3">Kelas</th>
                    <th className="py-3 pr-3">Kode</th>
                    <th className="py-3 pr-3">Tipe Dominan</th>
                    <th className="py-3 pr-3">Bakat Utama</th>
                    <th className="py-3 pr-3">Tanggal</th>
                    <th className="py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--fy-line)" }}>
                  {filteredAssessments.map((r) => (
                    <tr key={r.id} className="transition hover:bg-black/[0.02]">
                      <td className="tabular py-3 pr-3" style={{ color: "var(--fy-muted)" }}>
                        {r.nis}
                      </td>
                      <td className="py-3 pr-3 font-semibold" style={{ color: "var(--fy-ink)" }}>
                        {r.nama}
                      </td>
                      <td className="py-3 pr-3" style={{ color: "var(--fy-muted)" }}>
                        {r.kelas}
                      </td>
                      <td className="py-3 pr-3">
                        <span className="tabular rounded-full bg-[#FFE4A3] px-2.5 py-0.5 text-xs font-bold text-[#4A3400]">
                          {r.hollandCode}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-xs font-semibold text-[#1D7347]">
                        {RIASEC_META[r.dominant].name}
                      </td>
                      <td className="py-3 pr-3 text-xs" style={{ color: "var(--fy-muted)" }}>
                        {r.topTalents.slice(0, 2).join(", ")}
                      </td>
                      <td className="tabular py-3 pr-3 text-xs" style={{ color: "var(--fy-muted)" }}>
                        {new Date(r.createdAt).toLocaleDateString("id-ID")}
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          href={`/bk/siswa/${encodeURIComponent(r.id)}`}
                          className="inline-flex min-h-[34px] items-center rounded-full border px-3 text-xs font-semibold text-[#1D7347] hover:border-[#1D7347]"
                          style={{ borderColor: "var(--fy-line-2)" }}
                        >
                          Detail
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      ) : null}
    </div>
  );
}
