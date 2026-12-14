"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { FinancePeriodReport, ReportJenisFilter, ReportScope } from "@/lib/finance-report";
import type { Actor } from "@/lib/workflow";
import { isTuHead } from "@/lib/roles";
import {
  FINANCE_TERM_MAP,
  JENIS_LABEL,
  formatMonthLong,
  formatPercentId,
  formatRupiah,
  formatRupiahCompact,
} from "@/lib/ui-labels";
import { DataTable, type DataTableColumn } from "@/app/data-table";
import { DownloadSimple, Funnel, Printer } from "@/app/icons";

function humanPeriodPhrase(
  scope: ReportScope,
  month: string,
  semester: "ganjil" | "genap",
  tahunAjaran: string,
  calendarYear: string,
): string {
  if (scope === "monthly") return formatMonthLong(month).toLowerCase();
  if (scope === "calendar_year") return `tahun ${calendarYear}`;
  const [y1, y2] = tahunAjaran.split("/");
  if (scope === "yearly") return `tahun ajaran ${tahunAjaran}`;
  return semester === "ganjil"
    ? `semester ganjil ${tahunAjaran}`
    : `semester genap ${y1 && y2 ? tahunAjaran : tahunAjaran}`;
}

function chartRangeTitle(
  scope: ReportScope,
  month: string,
  semester: "ganjil" | "genap",
  tahunAjaran: string,
  calendarYear: string,
): string {
  if (scope === "monthly") return formatMonthLong(month);
  if (scope === "calendar_year") return `Januari sampai Desember ${calendarYear}`;
  const parts = tahunAjaran.split("/");
  const y1 = parts[0] || "2026";
  const y2 = parts[1] || String(Number(y1) + 1);
  if (scope === "yearly") return `Juli ${y1} sampai Juni ${y2}`;
  return semester === "ganjil" ? `Juli sampai Desember ${y1}` : `Januari sampai Juni ${y2}`;
}

export function LaporanPembiayaanPanel({
  actor,
  initialReport,
}: {
  actor: Actor;
  initialReport: FinancePeriodReport;
}) {
  const [report, setReport] = useState<FinancePeriodReport>(initialReport);
  const [jenis, setJenis] = useState<ReportJenisFilter>(initialReport.filter.jenis);
  const [scope, setScope] = useState<ReportScope>(initialReport.filter.scope);
  const [month, setMonth] = useState(initialReport.filter.month ?? "2026-07");
  const [semester, setSemester] = useState<"ganjil" | "genap">(initialReport.filter.semester ?? "ganjil");
  const [tahunAjaran, setTahunAjaran] = useState(initialReport.filter.tahunAjaran ?? "2026/2027");
  const [calendarYear, setCalendarYear] = useState(String(initialReport.filter.calendarYear ?? 2026));
  const [jurusan, setJurusan] = useState(initialReport.filter.jurusan ?? "");
  const [tingkat, setTingkat] = useState(initialReport.filter.tingkat ? String(initialReport.filter.tingkat) : "");
  const [showMoreFilters, setShowMoreFilters] = useState(Boolean(initialReport.filter.jurusan || initialReport.filter.tingkat));
  const [selectedRombel, setSelectedRombel] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const headUser = isTuHead(actor.role);
  const extraFilterCount = (jurusan ? 1 : 0) + (tingkat ? 1 : 0);

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    p.set("jenis", jenis);
    p.set("scope", scope);
    if (scope === "monthly") p.set("month", month);
    else if (scope === "calendar_year") p.set("calendarYear", calendarYear);
    else {
      p.set("tahunAjaran", tahunAjaran);
      if (scope === "semester") p.set("semester", semester);
    }
    if (jurusan) p.set("jurusan", jurusan);
    if (tingkat) p.set("tingkat", tingkat);
    return p.toString();
  }, [jenis, scope, month, semester, tahunAjaran, calendarYear, jurusan, tingkat]);

  const initialQueryRef = useRef(queryString);
  useEffect(() => {
    if (queryString === initialQueryRef.current) return;
    initialQueryRef.current = queryString;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setSelectedRombel("");
      try {
        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", `/laporan?${queryString}`);
        }
        const res = await fetch(`/api/finance/period-report?${queryString}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          setReport(await res.json());
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setSubmitError("Laporan belum berhasil dimuat, periksa filter lalu coba lagi");
        }
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [queryString]);

  async function submitMonthlyToPrincipal() {
    setSubmitting(true);
    setSubmitNotice(null);
    setSubmitError(null);
    try {
      const targetMonth = scope === "monthly" ? month : (report.filter.month ?? "2026-07");
      const res = await fetch("/api/reports/finance-monthly", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ month: targetMonth }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setSubmitError(data.error ?? "Ringkasan laporan gagal disiapkan, coba ulangi sesaat lagi");
        return;
      }
      const flushRes = await fetch("/api/integration/outbox", { method: "POST" });
      if (flushRes.ok) {
        setSubmitNotice(`Ringkasan pembiayaan ${formatMonthLong(targetMonth)} terkirim ke Kepala Sekolah`);
      } else {
        setSubmitNotice(`Ringkasan pembiayaan ${formatMonthLong(targetMonth)} tersimpan dan menunggu pengiriman ulang ke Kepala Sekolah`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const maxBar = Math.max(
    1,
    ...report.monthlySeries.map(m => Math.max(m.billed, m.received)),
  );
  const yTicks = [1, 0.5, 0].map(ratio => ({
    ratio,
    value: Math.round(maxBar * ratio),
    y: Math.round(20 + (1 - ratio) * 140),
  }));

  const rombelColumns: DataTableColumn<FinancePeriodReport["byRombel"][number]>[] = useMemo(
    () => [
      {
        key: "rombel",
        label: "Rombel",
        priority: 1,
        sticky: "left",
        sortValue: r => r.rombel,
        render: r => (
          <button
            type="button"
            className="button-secondary dt-touch-btn"
            onClick={() => setSelectedRombel(prev => (prev === r.rombel ? "" : r.rombel))}
          >
            {r.rombel} ({r.studentCount} murid)
          </button>
        ),
      },
      {
        key: "billed",
        label: FINANCE_TERM_MAP.billed.uiLabel,
        priority: 2,
        align: "right",
        sortValue: r => r.billed,
        render: r => <span className="num-col">{formatRupiah(r.billed)}</span>,
      },
      {
        key: "received",
        label: FINANCE_TERM_MAP.received.uiLabel,
        priority: 2,
        align: "right",
        sortValue: r => r.received,
        render: r => <span className="num-col">{formatRupiah(r.received)}</span>,
      },
      {
        key: "arrears",
        label: FINANCE_TERM_MAP.arrears.uiLabel,
        priority: 1,
        align: "right",
        sortValue: r => r.arrears,
        render: r => <span className="num-col">{formatRupiah(r.arrears)}</span>,
      },
      {
        key: "percent",
        label: FINANCE_TERM_MAP.realization.uiLabel,
        priority: 1,
        align: "right",
        sortValue: r => r.percent ?? -1,
        render: r => <strong className="num-col">{formatPercentId(r.percent)}</strong>,
      },
    ],
    [],
  );

  const drilledStudents = useMemo(
    () => (selectedRombel ? report.studentDetails.filter(s => s.rombel === selectedRombel) : []),
    [report.studentDetails, selectedRombel],
  );

  const subtitleText = `${JENIS_LABEL[jenis] ?? "Semua pembiayaan"}, ${humanPeriodPhrase(scope, month, semester, tahunAjaran, calendarYear)}`;
  const chartSubtitleRange = chartRangeTitle(scope, month, semester, tahunAjaran, calendarYear);
  const hasBilled = report.totals.billed > 0;
  const pctFormatted = formatPercentId(report.totals.percent);

  return (
    <section className="card laporan-shell">
      <div className="page-head">
        <div>
          <h1>Laporan pembiayaan</h1>
          <p className="sub-meta-line">
            {subtitleText}
            {loading ? " (memperbarui data)" : ""}
          </p>
        </div>
        <div className="action-group">
          {headUser ? (
            <button
              type="button"
              className="dt-touch-btn"
              disabled={submitting}
              onClick={submitMonthlyToPrincipal}
            >
              {submitting ? "Mengirim ke Kepala Sekolah" : "Kirim ke Kepala Sekolah"}
            </button>
          ) : null}
          <a
            href={`/api/finance/export?${queryString}`}
            download
            className="button-secondary dt-touch-btn"
          >
            <DownloadSimple size={16} weight="regular" aria-hidden="true" />
            <span>Unduh Excel</span>
          </a>
          <button type="button" className="button-secondary dt-touch-btn" onClick={() => window.print()}>
            <Printer size={16} weight="regular" aria-hidden="true" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {submitNotice ? (
        <div className="status-banner" role="status">
          {submitNotice}
        </div>
      ) : null}
      {submitError ? (
        <div className="alert-banner" role="alert">
          {submitError}
        </div>
      ) : null}

      <div className="filter-bar-primary" role="region" aria-label="Saring laporan pembiayaan">
        <label className="field-sm">
          Pembiayaan
          <select value={jenis} onChange={e => setJenis(e.target.value as ReportJenisFilter)}>
            <option value="ALL">Semua pembiayaan</option>
            <option value="PANGKAL">Biaya SPMB</option>
            <option value="SPP">SPP</option>
            <option value="KEGIATAN">Biaya Tahunan</option>
          </select>
        </label>

        <label className="field-sm">
          Periode
          <select value={scope} onChange={e => setScope(e.target.value as ReportScope)}>
            <option value="monthly">Bulanan</option>
            <option value="semester">Semester</option>
            <option value="yearly">Tahun ajaran</option>
            <option value="calendar_year">Tahun kalender</option>
          </select>
        </label>

        {scope === "monthly" ? (
          <label className="field-sm">
            Bulan
            <input type="month" value={month} onChange={e => setMonth(e.target.value)} />
          </label>
        ) : scope === "calendar_year" ? (
          <label className="field-xs">
            Tahun
            <input
              type="number"
              min={2020}
              max={2040}
              value={calendarYear}
              onChange={e => setCalendarYear(e.target.value)}
            />
          </label>
        ) : (
          <>
            <label className="field-sm">
              Tahun ajaran
              <input value={tahunAjaran} onChange={e => setTahunAjaran(e.target.value)} placeholder="2026/2027" />
            </label>
            {scope === "semester" ? (
              <label className="field-sm">
                Semester
                <select value={semester} onChange={e => setSemester(e.target.value as "ganjil" | "genap")}>
                  <option value="ganjil">Ganjil (Jul sampai Des)</option>
                  <option value="genap">Genap (Jan sampai Jun)</option>
                </select>
              </label>
            ) : null}
          </>
        )}

        <button
          type="button"
          className="button-secondary dt-touch-btn filter-drawer-toggle"
          aria-expanded={showMoreFilters}
          onClick={() => setShowMoreFilters(prev => !prev)}
        >
          <Funnel size={15} weight="regular" aria-hidden="true" />
          <span>{extraFilterCount > 0 ? `Filter lain (${extraFilterCount})` : "Filter lain"}</span>
        </button>
      </div>

      {showMoreFilters ? (
        <div className="filter-bar-secondary">
          <label className="field-sm">
            Jurusan
            <select value={jurusan} onChange={e => setJurusan(e.target.value)}>
              <option value="">Semua jurusan</option>
              <option value="TJKT">TJKT</option>
              <option value="MPLB">MPLB</option>
            </select>
          </label>
          <label className="field-sm">
            Tingkat kelas
            <select value={tingkat} onChange={e => setTingkat(e.target.value)}>
              <option value="">Semua kelas</option>
              <option value="10">Kelas 10</option>
              <option value="11">Kelas 11</option>
              <option value="12">Kelas 12</option>
            </select>
          </label>
          {extraFilterCount > 0 ? (
            <button
              type="button"
              className="button-secondary dt-touch-btn"
              onClick={() => {
                setJurusan("");
                setTingkat("");
              }}
            >
              Atur ulang filter lain
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="metric-hero-grid" aria-label="Ringkasan angka pembiayaan">
        <div className="metric-hero-primary">
          <span className="metric-label">{FINANCE_TERM_MAP.received.uiLabel}</span>
          <strong className="metric-figure-lg num-col">{formatRupiah(report.totals.received)}</strong>
          <span className="metric-sub">
            {hasBilled
              ? `${pctFormatted} (${formatRupiah(report.totals.received)} dari ${formatRupiah(report.totals.billed)})`
              : "Belum ada tagihan"}
          </span>
        </div>

        <div className="metric-hero-support">
          <div className="metric-support-item">
            <span className="metric-label">{FINANCE_TERM_MAP.billed.uiLabel}</span>
            <strong className="metric-figure-md num-col">{formatRupiah(report.totals.billed)}</strong>
          </div>
          <div className="metric-support-item" title={FINANCE_TERM_MAP.cashInPeriod.tooltip}>
            <span className="metric-label">{FINANCE_TERM_MAP.cashInPeriod.uiLabel}</span>
            <strong className="metric-figure-md num-col">{formatRupiah(report.totals.cashInPeriod)}</strong>
            <span className="metric-hint">Termasuk pelunasan periode sebelumnya</span>
          </div>
          <div className="metric-support-item">
            <span className="metric-label">{FINANCE_TERM_MAP.arrears.uiLabel}</span>
            <strong className="metric-figure-md num-col">{formatRupiah(report.totals.arrears)}</strong>
          </div>
        </div>
      </div>

      {report.studentStatus.total === 0 ? (
        <p className="muted" style={{ margin: "0.75rem 0 0", fontSize: "13.5px" }}>
          Belum ada murid yang ditagih pada periode ini
        </p>
      ) : (
        <div className="status-chip-row" aria-label="Sebaran status pembayaran murid">
          <span className="status-chip status-chip-paid">{report.studentStatus.paidFull} lunas</span>
          <span className="status-chip status-chip-partial">{report.studentStatus.partial} mencicil</span>
          <span className="status-chip status-chip-unpaid">{report.studentStatus.unpaid} belum bayar</span>
        </div>
      )}

      <div className="chart-section">
        <div className="chart-header-row">
          <h2>Uang masuk dibanding tagihan, {chartSubtitleRange}</h2>
          {hasBilled ? (
            <div className="chart-legend" aria-hidden="true">
              <span>
                <i className="chart-legend-dot is-billed" />
                {FINANCE_TERM_MAP.billed.uiLabel}
              </span>
              <span>
                <i className="chart-legend-dot is-paid" />
                {FINANCE_TERM_MAP.received.uiLabel}
              </span>
            </div>
          ) : null}
        </div>

        {!hasBilled ? (
          <div className="empty-state-box">
            <p>Belum ada tagihan untuk periode ini</p>
            {headUser ? (
              <Link href="/pengaturan" className="button button-secondary dt-touch-btn">
                Buat tagihan
              </Link>
            ) : (
              <span className="muted">Hubungi Kepala TU untuk menerbitkan tagihan periode ini</span>
            )}
          </div>
        ) : (
          <div className="scroll">
            <svg
              role="img"
              aria-label={`Grafik uang masuk dibanding tagihan ${chartSubtitleRange}: tagihan ${formatRupiah(report.totals.billed)}, sudah dibayar ${formatRupiah(report.totals.received)} (${pctFormatted})`}
              width={Math.max(540, report.monthlySeries.length * 88 + 72)}
              height={216}
            >
              {yTicks.map(tick => (
                <g key={tick.ratio}>
                  <line
                    x1={64}
                    y1={tick.y}
                    x2={Math.max(524, report.monthlySeries.length * 88 + 56)}
                    y2={tick.y}
                    stroke="#e5dfd4"
                    strokeWidth={1}
                  />
                  <text x={56} y={tick.y + 4} textAnchor="end" fontSize={11} fill="#667085">
                    {formatRupiahCompact(tick.value)}
                  </text>
                </g>
              ))}
              {report.monthlySeries.map((m, idx) => {
                const x = idx * 84 + 80;
                const hBilled = Math.round((m.billed / maxBar) * 140);
                const hRecv = Math.round((m.received / maxBar) * 140);
                const pctBar = m.billed > 0 ? formatPercentId(m.percent) : "-";
                return (
                  <g key={m.month}>
                    <rect x={x} y={160 - hBilled} width={22} height={hBilled} fill="#a8bed6" rx={4}>
                      <title>
                        {`${formatMonthLong(m.month)} | ${FINANCE_TERM_MAP.billed.uiLabel}: ${formatRupiah(m.billed)}`}
                      </title>
                    </rect>
                    <rect x={x + 26} y={160 - hRecv} width={22} height={hRecv} fill="#173b63" rx={4}>
                      <title>
                        {`${formatMonthLong(m.month)} | ${FINANCE_TERM_MAP.received.uiLabel}: ${formatRupiah(m.received)} (${pctBar})`}
                      </title>
                    </rect>
                    <text x={x + 24} y={180} textAnchor="middle" fontSize={11.5} fill="#2b3446">
                      {m.label}
                    </text>
                    <text x={x + 24} y={197} textAnchor="middle" fontSize={10.5} fill="#667085">
                      {pctBar}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      <div className="section-divider">
        <h2 style={{ marginBottom: "0.65rem" }}>Rincian per rombel</h2>
        <DataTable
          rows={report.byRombel}
          rowKey={r => `${r.rombel}-${r.angkatan}`}
          columns={rombelColumns}
          emptyMessage="Belum ada tagihan pada filter ini"
          emptyHint="Ubah pilihan periode atau buat tagihan di menu Pengaturan"
          caption="Laporan pembiayaan per rombel"
          showEmptyIllustration={false}
        />
      </div>

      {selectedRombel ? (
        <div className="section-divider">
          <div className="card-head">
            <h2>Daftar murid rombel {selectedRombel}</h2>
            <button type="button" className="button-secondary button-sm" onClick={() => setSelectedRombel("")}>
              Tutup rincian
            </button>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>NIS</th>
                  <th>Nama murid</th>
                  <th className="num-col">{FINANCE_TERM_MAP.billed.uiLabel}</th>
                  <th className="num-col">{FINANCE_TERM_MAP.received.uiLabel}</th>
                  <th className="num-col">{FINANCE_TERM_MAP.arrears.uiLabel}</th>
                  <th className="num-col">{FINANCE_TERM_MAP.realization.uiLabel}</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {drilledStudents.map(st => (
                  <tr key={st.studentId}>
                    <td className="num-col">{st.nis}</td>
                    <td>{st.nama}</td>
                    <td className="num-col">{formatRupiah(st.billed)}</td>
                    <td className="num-col">{formatRupiah(st.received)}</td>
                    <td className="num-col">{formatRupiah(st.arrears)}</td>
                    <td className="num-col">{st.percentText.replace(".", ",")}</td>
                    <td>
                      <Link href={`/keuangan?studentId=${encodeURIComponent(st.studentId)}`}>
                        Lihat rincian
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="section-divider">
        <h2 style={{ fontSize: "14px", marginBottom: "0.45rem" }}>Keterangan angka</h2>
        <ul className="muted definition-list">
          <li>
            {FINANCE_TERM_MAP.billed.uiLabel} ({FINANCE_TERM_MAP.billed.officialTerm}): {FINANCE_TERM_MAP.billed.definition}
          </li>
          <li>
            {FINANCE_TERM_MAP.received.uiLabel} ({FINANCE_TERM_MAP.received.officialTerm}): {FINANCE_TERM_MAP.received.definition}
          </li>
          <li>
            {FINANCE_TERM_MAP.cashInPeriod.uiLabel} ({FINANCE_TERM_MAP.cashInPeriod.officialTerm}): {FINANCE_TERM_MAP.cashInPeriod.definition}
          </li>
        </ul>
      </div>
    </section>
  );
}
