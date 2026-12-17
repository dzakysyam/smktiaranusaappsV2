"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Search, Users } from "lucide-react";
import ActivityRibbon from "@/components/bits/activity-ribbon";
import { escapeCsvCell, RIASEC_META, type RiasecCode } from "@/lib/riasec-instrument";
import type { BkDashboardData } from "@/lib/repository";

const CODES: readonly RiasecCode[] = ["R", "I", "A", "S", "E", "C"];

export function BkDashboardClient({
  initialData,
  canManageMaster,
}: {
  initialData: BkDashboardData;
  canManageMaster: boolean;
}) {
  const [data, setData] = useState<BkDashboardData>(initialData);
  const [selectedPeriod, setSelectedPeriod] = useState(initialData.periodLabel);
  const [selectedClass, setSelectedClass] = useState("");
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<string>("ALL");
  const [loadingFilter, setLoadingFilter] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
  }

  const sudahDash = Math.round((data.participationPct / 100) * 283);

  return (
    <div className="space-y-6">
      {/* Filter Periode & Kelas + Aksi Utama */}
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[#D9E1D9] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="bk-periode" className="block text-xs font-semibold text-[#45594F]">
              Periode Asesmen
            </label>
            <select
              id="bk-periode"
              value={selectedPeriod}
              onChange={(e) => {
                setSelectedPeriod(e.target.value);
                void refreshFilter(e.target.value, selectedClass);
              }}
              className="mt-1 min-h-[44px] rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] px-3 text-sm font-medium text-[#182820]"
            >
              {data.availablePeriods.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bk-kelas" className="block text-xs font-semibold text-[#45594F]">
              Filter Kelas
            </label>
            <select
              id="bk-kelas"
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                void refreshFilter(selectedPeriod, e.target.value);
              }}
              className="mt-1 min-h-[44px] min-w-[160px] rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] px-3 text-sm font-medium text-[#182820]"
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
            <span className="pb-2.5 text-xs font-medium text-[#0B5146]">Memperbarui...</span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canManageMaster ? (
            <Link
              href="/bk/master"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D9E1D9] bg-[#F7F6F1] px-4 text-sm font-semibold text-[#182820] hover:bg-[#E7F2EF]"
            >
              <Users size={16} />
              <span>Master Siswa</span>
            </Link>
          ) : null}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredAssessments.length === 0}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0B5146] px-5 text-sm font-semibold text-white hover:bg-[#083E35] disabled:opacity-50"
          >
            <Download size={16} />
            <span>Unduh CSV ({filteredAssessments.length})</span>
          </button>
        </div>
      </section>

      {errorMsg ? (
        <div role="alert" className="rounded-xl border border-[#fecdca] bg-[#fef3f2] p-4 text-sm text-[#b42318]">
          {errorMsg}
        </div>
      ) : null}

      {/* 1. Tiga Metrik Utama (Urutan persis Dashboard BK lama) */}
      <section aria-label="Ringkasan partisipasi asesmen" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-[#D9E1D9] bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#45594F]">Total Siswa</p>
          <p className="tabular mt-2 text-3xl font-bold text-[#182820]">{data.totalSiswa}</p>
          <p className="mt-1 text-xs text-[#45594F]">
            {selectedClass ? `Populasi kelas ${selectedClass}` : "Populasi siswa unik periode aktif"}
          </p>
        </article>

        <article className="rounded-2xl border border-[#D9E1D9] bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0B5146]">Sudah Asesmen</p>
          <p className="tabular mt-2 text-3xl font-bold text-[#0B5146]">{data.sudahAsesmen}</p>
          <p className="tabular mt-1 text-xs text-[#45594F]">
            {data.participationPct}% dari total siswa
          </p>
        </article>

        <article className="rounded-2xl border border-[#D9E1D9] bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#9A4A2E]">Belum Asesmen</p>
          <p className="tabular mt-2 text-3xl font-bold text-[#9A4A2E]">{data.belumAsesmen}</p>
          <p className="tabular mt-1 text-xs text-[#45594F]">
            {data.totalSiswa > 0 ? `${Math.round((data.belumAsesmen / data.totalSiswa) * 1000) / 10}% perlu tindak lanjut` : "Tambahkan data di Master Siswa"}
          </p>
        </article>
      </section>

      {/* 2. Persentase Belum Asesmen per Kelas & Komposisi Status Pengisian */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#D9E1D9] bg-white p-5 lg:col-span-7">
          <h2 className="text-base font-bold text-[#182820]">Persentase Belum Asesmen per Kelas</h2>
          <p className="mt-0.5 text-xs text-[#45594F]">
            Memudahkan Guru BK memprioritaskan kelas yang paling banyak belum mengisi.
          </p>

          {data.classProgress.length === 0 ? (
            <p className="mt-6 rounded-xl border border-dashed border-[#D9E1D9] bg-[#F7F6F1] p-6 text-center text-sm text-[#45594F]">
              Belum ada data populasi kelas pada periode {selectedPeriod}. Tambahkan siswa di menu Master Siswa atau tunggu pengisian siswa.
            </p>
          ) : (
            <div className="mt-4 space-y-3.5" role="list" aria-label="Persentase belum asesmen tiap kelas">
              {data.classProgress.map((row) => (
                <div key={row.kelas} role="listitem">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold text-[#182820]">{row.kelas}</span>
                    <span className="tabular text-xs font-medium text-[#45594F]">
                      {row.belumAsesmen} dari {row.totalSiswa} siswa belum mengisi ({row.persenBelum}%)
                    </span>
                  </div>
                  <div
                    className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E7F2EF]"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full bg-[#9A4A2E]"
                      style={{ width: `${row.persenBelum}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#D9E1D9] bg-white p-5 lg:col-span-5">
          <h2 className="text-base font-bold text-[#182820]">Komposisi Status Pengisian</h2>
          <p className="mt-0.5 text-xs text-[#45594F]">
            Perbandingan siswa sudah mengisi terhadap total populasi aktif.
          </p>

          <div className="mt-5 flex flex-col items-center gap-4 sm:flex-row">
            <svg viewBox="0 0 120 120" className="h-32 w-32 shrink-0" role="img" aria-label={`Sudah asesmen ${data.participationPct} persen, ${data.sudahAsesmen} dari ${data.totalSiswa} siswa`}>
              <circle cx="60" cy="60" r="45" fill="none" stroke="#F7F6F1" strokeWidth="14" />
              <circle
                cx="60"
                cy="60"
                r="45"
                fill="none"
                stroke="#0B5146"
                strokeWidth="14"
                strokeDasharray={`${sudahDash} 283`}
                transform="rotate(-90 60 60)"
                strokeLinecap="round"
              />
              <text
                x="60"
                y="64"
                textAnchor="middle"
                className="tabular fill-[#182820] text-[18px] font-bold"
              >
                {data.participationPct}%
              </text>
            </svg>

            <dl className="w-full space-y-2 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-[#E7F2EF] px-3 py-2">
                <dt className="font-medium text-[#0B5146]">Sudah mengisi</dt>
                <dd className="tabular font-bold text-[#0B5146]">{data.sudahAsesmen} siswa</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#F7F6F1] px-3 py-2">
                <dt className="font-medium text-[#9A4A2E]">Belum mengisi</dt>
                <dd className="tabular font-bold text-[#9A4A2E]">{data.belumAsesmen} siswa</dd>
              </div>
              <div className="flex items-center justify-between border-t border-[#D9E1D9] pt-2 text-xs text-[#45594F]">
                <dt>Total penyebut</dt>
                <dd className="tabular font-semibold">{data.totalSiswa} siswa</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* 3. Pengisian Terbaru (5 Responden Terakhir) */}
      <section className="rounded-2xl border border-[#D9E1D9] bg-white p-5">
        <h2 className="text-base font-bold text-[#182820]">Pengisian Terbaru</h2>
        <p className="mt-0.5 text-xs text-[#45594F]">
          Lima siswa terakhir yang menyelesaikan asesmen RIASEC.
        </p>

        {data.recentAssessments.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-[#D9E1D9] bg-[#F7F6F1] p-5 text-center text-sm text-[#45594F]">
            Belum ada pengisian terbaru pada filter aktif.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#D9E1D9]">
            {data.recentAssessments.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#182820]">{r.nama}</p>
                  <p className="tabular text-xs text-[#45594F]">
                    {r.kelas} · NIS {r.nis} · {new Date(r.createdAt).toLocaleDateString("id-ID")}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="tabular rounded-md bg-[#FFE4A3] px-2.5 py-1 text-xs font-bold text-[#4A3400]">
                    {r.hollandCode}
                  </span>
                  <Link
                    href={`/bk/siswa/${encodeURIComponent(r.id)}`}
                    className="inline-flex min-h-[38px] items-center rounded-lg border border-[#D9E1D9] px-3 text-xs font-semibold text-[#0B5146] hover:bg-[#E7F2EF]"
                  >
                    Detail siswa
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Distribusi 6 Tipe Holland (di bawah bagian monitoring sesuai Master Prompt) */}
      <section className="space-y-4">
        <ActivityRibbon
          label="Sebaran Enam Tipe Minat Holland (R-I-A-S-E-C)"
          unit="siswa"
          color="#0B5146"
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

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CODES.map((code) => {
            const active = filterType === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => setFilterType(active ? "ALL" : code)}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? "border-[#0B5146] bg-[#E7F2EF]"
                    : "border-[#D9E1D9] bg-white hover:border-[#0B5146]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-white"
                    style={{ backgroundColor: RIASEC_META[code].color }}
                  >
                    {code}
                  </span>
                  <span className="tabular text-xl font-bold text-[#182820]">
                    {data.typeCounts[code] ?? 0}
                  </span>
                </div>
                <p className="mt-2 truncate text-xs font-semibold text-[#45594F]">
                  {RIASEC_META[code].short}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Pencarian, Filter Tipe & Daftar Hasil Lengkap */}
      <section className="rounded-2xl border border-[#D9E1D9] bg-white p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#45594F]"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, NIS, kelas, atau kode Holland..."
              aria-label="Cari hasil asesmen siswa"
              className="min-h-[44px] w-full rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] pl-9 pr-3 text-sm text-[#182820]"
            />
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            aria-label="Filter tipe dominan"
            className="min-h-[44px] rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] px-3 text-sm text-[#182820]"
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
          <div className="mt-5 rounded-xl border border-dashed border-[#D9E1D9] bg-[#F7F6F1] p-8 text-center">
            <p className="text-sm font-semibold text-[#182820]">
              {data.assessments.length === 0
                ? "Belum ada data asesmen pada periode ini"
                : "Pencarian tidak menemukan hasil"}
            </p>
            <p className="mt-1 text-xs text-[#45594F]">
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
                  className="rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] p-3.5 text-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#182820]">{r.nama}</p>
                      <p className="tabular text-xs text-[#45594F]">
                        NIS {r.nis} · {r.kelas}
                      </p>
                    </div>
                    <span className="tabular rounded-md bg-[#FFE4A3] px-2 py-0.5 text-xs font-bold text-[#4A3400]">
                      {r.hollandCode}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-[#0B5146]">
                      {RIASEC_META[r.dominant].name}
                    </span>
                    <Link
                      href={`/bk/siswa/${encodeURIComponent(r.id)}`}
                      className="font-semibold text-[#0B5146] underline"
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
                  <tr className="border-b border-[#D9E1D9] text-xs font-semibold text-[#45594F]">
                    <th className="py-2.5 pr-3">NIS</th>
                    <th className="py-2.5 pr-3">Nama Siswa</th>
                    <th className="py-2.5 pr-3">Kelas</th>
                    <th className="py-2.5 pr-3">Kode</th>
                    <th className="py-2.5 pr-3">Tipe Dominan</th>
                    <th className="py-2.5 pr-3">Bakat Utama</th>
                    <th className="py-2.5 pr-3">Tanggal</th>
                    <th className="py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9E1D9]">
                  {filteredAssessments.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F7F6F1]/70">
                      <td className="tabular py-3 pr-3 text-[#45594F]">{r.nis}</td>
                      <td className="py-3 pr-3 font-semibold text-[#182820]">{r.nama}</td>
                      <td className="py-3 pr-3 text-[#45594F]">{r.kelas}</td>
                      <td className="py-3 pr-3">
                        <span className="tabular rounded-md bg-[#FFE4A3] px-2 py-0.5 text-xs font-bold text-[#4A3400]">
                          {r.hollandCode}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-xs font-semibold text-[#0B5146]">
                        {RIASEC_META[r.dominant].name}
                      </td>
                      <td className="py-3 pr-3 text-xs text-[#45594F]">
                        {r.topTalents.slice(0, 2).join(", ")}
                      </td>
                      <td className="tabular py-3 pr-3 text-xs text-[#45594F]">
                        {new Date(r.createdAt).toLocaleDateString("id-ID")}
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          href={`/bk/siswa/${encodeURIComponent(r.id)}`}
                          className="font-semibold text-[#0B5146] hover:underline"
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
    </div>
  );
}
