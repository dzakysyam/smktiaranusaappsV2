"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSlidingPill } from "@/components/motion/use-sliding-pill";
import type { Letter, Report, Role } from "@/lib/workflow";
import {
  actionItems,
  buildRows,
  cashSeries,
  comparePeriods,
  filterRows,
  followUps,
  formatDateTime,
  formatPercent,
  formatShortDate,
  granularityLabel,
  groupLabel,
  inCurrentPeriod,
  letterSegments,
  paginate,
  percent,
  periodNames,
  reportSegments,
  sortRows,
  syncSegments,
  waitingLabel,
  workSeries,
  type ActivityEntry,
  type FollowUp,
  type Granularity,
  type GroupFilter,
  type KindTab,
  type PaymentPoint,
  type PeriodCompare,
  type RowMeta,
  type Segment,
  type SortDir,
  type SortKey,
  type SourceStatus,
  type TimeScope,
  type Tone,
  type TrendMetric,
  type TrendPoint,
} from "@/lib/dashboard-model";
import { formatRupiah, formatRupiahCompact } from "@/lib/ui-labels";
import { CaretDown, CaretUp, Printer } from "./icons";

export type FinanceOverview = {
  pendingCount: number;
  verifiedCount: number;
  totalCharges: number;
};

type Props = {
  letters: Letter[];
  reports: Report[];
  updatedAt?: string;
  financeSummary?: FinanceOverview | null;
  actorRole?: Role;
  basePath?: { surat: string; laporan: string; keuangan: string };
  /** Tanggal dan label per baris, diisi bila sumber data menyimpan tanggal. Data resmi saat ini belum menyimpannya. */
  rowMeta?: Record<string, RowMeta>;
  /** Aktivitas terbaru. Panel tidak ditampilkan bila kosong. */
  activity?: ActivityEntry[];
  /** Pembayaran tanpa identitas murid untuk uang masuk dan antrean cek. */
  payments?: PaymentPoint[];
  /** Waktu acuan periode berjalan (ISO). Diisi server agar hasil render konsisten. */
  now?: string;
  /** Status tiap sumber data. Bila tidak diisi, sumber dianggap berhasil dibaca. */
  sources?: { work?: SourceStatus; dates?: SourceStatus; finance?: SourceStatus };
};

const PAGE_SIZE = 8;

const kindLabel = { surat: "Surat", laporan: "Laporan" } as const;

function Dot({ tone }: { tone: Tone }) {
  return <span className={`dot dot-${tone}`} aria-hidden="true" />;
}

function SegmentBar({ segments, label }: { segments: Segment[]; label: string }) {
  const visible = segments.filter(segment => segment.count > 0);
  return (
    <div className="seg-bar" role="img" aria-label={label}>
      {visible.map(segment => (
        <span
          key={segment.key}
          className={`seg seg-${segment.tone}`}
          style={{ flexGrow: segment.count }}
        />
      ))}
    </div>
  );
}

function StatusPanel({
  title,
  headline,
  headlineNote,
  total,
  segments,
  empty,
  showPercent = true,
}: {
  title: string;
  headline: number;
  headlineNote: string;
  total: number;
  segments: Segment[];
  empty: string;
  showPercent?: boolean;
}) {
  return (
    <div className="status-panel">
      <h3 className="dash-subtitle">{title}</h3>
      {total === 0 ? (
        <p className="dash-empty">{empty}</p>
      ) : (
        <>
          <p className="status-headline">
            <strong>{headline}</strong>
            <span>{headlineNote}</span>
          </p>
          <SegmentBar
            segments={segments}
            label={`${title}: ${segments.map(s => `${s.label} ${s.count}`).join(", ")}`}
          />
          <ul className="legend">
            {segments.map(segment => {
              const pct = percent(segment.count, total);
              return (
                <li key={segment.key}>
                  <Dot tone={segment.tone} />
                  <span className="legend-label">{segment.label}</span>
                  <span className="legend-count">
                    {segment.count}
                    {showPercent && pct !== null ? (
                      <span className="legend-pct">{formatPercent(pct)}</span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}


function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Angka naik sekali sekitar 500 ms saat pertama tampil. Render server tetap menampilkan nilai akhir. */
function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const done = useRef(false);
  useEffect(() => {
    if (done.current || prefersReducedMotion() || value === 0) {
      setShown(value);
      return;
    }
    done.current = true;
    const start = performance.now();
    let frame = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 500);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{format(shown)}</>;
}

const formatCount = (n: number) => new Intl.NumberFormat("id-ID").format(n);

function deltaText(compare: PeriodCompare, names: { current: string; previous: string }, money: boolean): string {
  const previousName = names.previous;
  if (compare.delta === null) {
    return compare.current === 0 && compare.previous > 0
      ? `Belum ada data ${names.current.toLowerCase()}`
      : `Belum ada data ${previousName}`;
  }
  if (compare.delta === 0) return `Sama dengan ${previousName}`;
  const sign = compare.delta > 0 ? "+" : "-";
  const abs = Math.abs(compare.delta);
  return `${sign}${money ? formatRupiahCompact(abs) : formatCount(abs)} dari ${previousName}`;
}

function RetryBox({ message }: { message: string }) {
  return (
    <div className="dash-error" role="alert">
      <p>{message}</p>
      <button type="button" className="button-secondary button-sm" onClick={() => window.location.reload()}>
        Coba lagi
      </button>
    </div>
  );
}

type KpiProps = {
  label: string;
  href: string;
  value: number | null;
  format: (n: number) => string;
  state: "ok" | "error" | "missing";
  missingText: string;
  caption: string;
  delta?: string | null;
};

function KpiCard({ label, href, value, format, state, missingText, caption, delta }: KpiProps) {
  return (
    <Link className="kpi-card" href={href}>
      <span className="kpi-label">{label}</span>
      {state === "error" ? (
        <strong className="kpi-value kpi-value-muted">Gagal dimuat</strong>
      ) : state === "missing" || value === null ? (
        <strong className="kpi-value kpi-value-muted">{missingText}</strong>
      ) : (
        <strong className="kpi-value num-col">
          <CountUp value={value} format={format} />
        </strong>
      )}
      {delta && state === "ok" ? <span className="kpi-delta num-col">{delta}</span> : null}
      <span className="kpi-caption">{state === "error" ? "Sumber data tidak dapat dibaca" : caption}</span>
    </Link>
  );
}

function TrendChart({
  points,
  money,
  unit,
}: {
  points: TrendPoint[];
  money: boolean;
  unit: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...points.map(p => p.value));
  const fmt = (n: number) => (money ? formatRupiah(n) : `${formatCount(n)} ${unit}`);
  const shown = active ?? points.length - 1;
  return (
    <div className="trend">
      <p className="trend-readout num-col" aria-live="polite">
        <strong>{fmt(points[shown].value)}</strong>
        <span>{points[shown].longLabel}</span>
      </p>
      <div className="trend-bars" role="group" aria-label="Nilai per periode, pilih batang untuk membaca nilainya">
        {points.map((point, index) => (
          <button
            key={point.key}
            type="button"
            className={`trend-bar${index === points.length - 1 ? " is-current" : ""}${index === shown ? " is-active" : ""}`}
            aria-label={`${point.longLabel}: ${fmt(point.value)}`}
            aria-pressed={index === shown}
            onMouseEnter={() => setActive(index)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(index)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(index)}
          >
            <span className="trend-track">
              <span className="trend-fill" style={{ height: `${(point.value / max) * 100}%` }} />
            </span>
            <span className="trend-label">{point.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const SORT_LABEL: Record<Exclude<SortKey, "prioritas">, string> = {
  pekerjaan: "Pekerjaan",
  status: "Status",
  diperbarui: "Diperbarui",
};

function SortHeader({
  column,
  sort,
  onSort,
}: {
  column: Exclude<SortKey, "prioritas">;
  sort: { key: SortKey; dir: SortDir };
  onSort: (key: Exclude<SortKey, "prioritas">) => void;
}) {
  const activeSort = sort.key === column;
  return (
    <th scope="col" aria-sort={activeSort ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>
        {SORT_LABEL[column]}
        <span className={`sort-icon${activeSort ? " is-active" : ""}`} aria-hidden="true">
          {activeSort && sort.dir === "asc" ? <CaretUp size={12} weight="bold" /> : <CaretDown size={12} weight="bold" />}
        </span>
      </button>
    </th>
  );
}

export function WorkOverview({
  letters,
  reports,
  updatedAt,
  financeSummary = null,
  actorRole,
  basePath = { surat: "/surat", laporan: "/laporan", keuangan: "/keuangan" },
  rowMeta = {},
  activity = [],
  payments = [],
  now,
  sources = {},
}: Props) {
  const [granularity, setGranularity] = useState<Granularity>("mingguan");
  const [metric, setMetric] = useState<TrendMetric>("pekerjaan");
  const [tab, setTab] = useState<KindTab>("all");
  const periodBar = useSlidingPill<HTMLDivElement>(granularity);
  const metricBar = useSlidingPill<HTMLDivElement>(metric);
  const workBar = useSlidingPill<HTMLDivElement>(tab);
  const [group, setGroup] = useState<GroupFilter>("all");
  const [scope, setScope] = useState<TimeScope>("semua");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: "prioritas", dir: "asc" });
  const tableHeading = useRef<HTMLHeadingElement>(null);

  const nowIso = now ?? new Date().toISOString();
  const workState = sources.work ?? "ok";
  const datesState = sources.dates ?? "ok";
  const financeState: SourceStatus = sources.finance ?? (financeSummary ? "ok" : "none");
  const names = periodNames[granularity];

  const rows = buildRows(letters, reports, rowMeta);
  const hasDates = rows.some(row => row.updatedAt);
  const scoped =
    scope === "periode" && hasDates ? rows.filter(r => inCurrentPeriod(r.updatedAt, nowIso, granularity)) : rows;
  const filtered = sortRows(filterRows(scoped, { tab, group, query }), sort.key, sort.dir);
  const view = paginate(filtered, page, PAGE_SIZE);
  const hasFilter = tab !== "all" || group !== "all" || scope !== "semua" || query.trim().length > 0;

  const actions = actionItems(letters, reports);
  const queue: FollowUp[] = followUps(rows, financeState === "ok" ? payments : [], nowIso);
  const pendingPayments = queue.filter(item => item.kind === "pembayaran").length;
  const sentReports = reports.filter(r => r.syncStatus === "SENT").length;

  const letterTrend = workSeries(rows.filter(r => r.kind === "surat"), nowIso, granularity);
  const reportTrend = workSeries(rows.filter(r => r.kind === "laporan"), nowIso, granularity);
  const workTrend = workSeries(rows, nowIso, granularity);
  const cashTrend = cashSeries(payments, nowIso, granularity);
  const cashCompare = comparePeriods(cashTrend);
  const letterCompare = comparePeriods(letterTrend);
  const reportCompare = comparePeriods(reportTrend);
  const datesKnown = datesState === "ok" && hasDates;

  const hasFinance = Boolean(financeSummary && financeSummary.totalCharges > 0);
  const financePayments = hasFinance ? financeSummary!.verifiedCount + financeSummary!.pendingCount : 0;
  const financeSegments: Segment[] = hasFinance
    ? [
        { key: "verified", label: "Sudah dibayar", count: financeSummary!.verifiedCount, tone: "success" },
        { key: "pending", label: "Menunggu cek", count: financeSummary!.pendingCount, tone: "warning" },
      ]
    : [];

  const hrefFor = (kind: FollowUp["kind"]) =>
    kind === "surat" ? basePath.surat : kind === "laporan" ? basePath.laporan : basePath.keuangan;

  function resetPage<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  function resetFilters() {
    setTab("all");
    setGroup("all");
    setScope("semua");
    setQuery("");
    setPage(1);
  }

  function onSort(key: Exclude<SortKey, "prioritas">) {
    // Klik pertama memakai arah bawaan kolom, klik kedua membalik, klik ketiga kembali ke urutan prioritas.
    const first: SortDir = key === "diperbarui" ? "desc" : "asc";
    setSort(prev =>
      prev.key !== key
        ? { key, dir: first }
        : prev.dir === first
          ? { key, dir: first === "asc" ? "desc" : "asc" }
          : { key: "prioritas", dir: "asc" },
    );
    setPage(1);
  }

  function showAttention() {
    resetFilters();
    setGroup("attention");
    tableHeading.current?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    tableHeading.current?.focus({ preventScroll: true });
  }

  const tabs: { key: KindTab; label: string; count: number }[] = [
    { key: "all", label: "Semua", count: scoped.length },
    { key: "surat", label: "Surat", count: scoped.filter(r => r.kind === "surat").length },
    { key: "laporan", label: "Laporan", count: scoped.filter(r => r.kind === "laporan").length },
  ];
  const groups = (Object.keys(groupLabel) as GroupFilter[]).map(key => ({
    key,
    label: groupLabel[key],
    count: key === "all" ? scoped.length : scoped.filter(r => r.group === key).length,
  }));

  const trendPoints = metric === "uang" ? cashTrend : workTrend;
  const trendTotal = trendPoints.reduce((sum, p) => sum + p.value, 0);

  return (
    <section className="dash" aria-labelledby="overview-title">
      <header className="dash-head">
        <div>
          <h1 id="overview-title">
            {actorRole === "principal" ? "Ringkasan pengawasan TU" : "Ringkasan kerja"}
          </h1>
          <p className="dash-sub">
            Sumber data: {updatedAt ? `SENTRA, diperbarui ${updatedAt}` : "data operasional yang tercatat di SENTRA"}
          </p>
        </div>
        <div className="dash-head-tools">
          <div className="period-switch t-tabs" role="group" aria-label="Periode ringkasan" ref={periodBar}>
            <span className="t-tabs-pill" aria-hidden="true" />
            {(Object.keys(granularityLabel) as Granularity[]).map(key => (
              <button
                key={key}
                type="button"
                aria-pressed={granularity === key}
                onClick={() => {
                  setGranularity(key);
                  setPage(1);
                }}
              >
                {granularityLabel[key]}
              </button>
            ))}
          </div>
          <button type="button" className="button-secondary button-sm dash-print" onClick={() => window.print()}>
            <Printer size={15} weight="regular" aria-hidden="true" />
            <span>Cetak ringkasan</span>
          </button>
        </div>
      </header>

      {actorRole === "principal" ? (
        <p role="status" className="status-banner">
          Mode pengawasan Kepala Sekolah menampilkan ringkasan surat, laporan TU, dan rekap keuangan agregat secara hanya baca sementara persetujuan resmi laporan dilakukan melalui Humanis Insight
        </p>
      ) : null}

      <section className="kpi-row" aria-label={`Angka utama, ${names.current.toLowerCase()}`}>
        <KpiCard
          label="Perlu ditindaklanjuti"
          href="#tindak-lanjut"
          value={queue.length}
          format={formatCount}
          state={workState === "error" ? "error" : "ok"}
          missingText="Belum tercatat"
          caption={queue.length ? "Antrean saat ini, termasuk pembayaran menunggu cek" : "Tidak ada antrean saat ini"}
        />
        <KpiCard
          label="Surat diperbarui"
          href={basePath.surat}
          value={datesKnown ? letterCompare.current : null}
          format={formatCount}
          state={workState === "error" || datesState === "error" ? "error" : datesKnown ? "ok" : "missing"}
          missingText="Belum tercatat"
          caption={datesKnown ? `${names.current}, menurut perubahan status terakhir` : "Tanggal perubahan belum tercatat"}
          delta={datesKnown ? deltaText(letterCompare, names, false) : null}
        />
        <KpiCard
          label="Laporan diperbarui"
          href={basePath.laporan}
          value={datesKnown ? reportCompare.current : null}
          format={formatCount}
          state={workState === "error" || datesState === "error" ? "error" : datesKnown ? "ok" : "missing"}
          missingText="Belum tercatat"
          caption={datesKnown ? `${names.current}, menurut perubahan status terakhir` : "Tanggal perubahan belum tercatat"}
          delta={datesKnown ? deltaText(reportCompare, names, false) : null}
        />
        <KpiCard
          label="Uang masuk"
          href={basePath.keuangan}
          value={financeState === "ok" ? cashCompare.current : null}
          format={formatRupiah}
          state={financeState === "error" ? "error" : financeState === "ok" ? "ok" : "missing"}
          missingText="Belum tersedia"
          caption={
            financeState !== "ok"
              ? "Muncul setelah data pembayaran dapat dibaca sesuai izin Anda"
              : payments.length
                ? `${names.current}, pembayaran diterima menurut tanggal bayar`
                : "Belum ada pembayaran tercatat"
          }
          delta={financeState === "ok" && payments.length ? deltaText(cashCompare, names, true) : null}
        />
      </section>

      <div className="dash-main">
        <section className="dash-surface trend-surface" aria-labelledby="trend-title">
          <div className="trend-head">
            <div>
              <h2 id="trend-title" className="dash-title">
                Tren {metric === "uang" ? "uang masuk" : "pekerjaan"}
              </h2>
              <p className="dash-note">
                {metric === "uang"
                  ? "Pembayaran diterima per periode menurut tanggal bayar"
                  : "Surat dan laporan per periode menurut perubahan status terakhir"}
              </p>
            </div>
            <div className="metric-switch t-tabs" role="group" aria-label="Data tren" ref={metricBar}>
              <span className="t-tabs-pill" aria-hidden="true" />
              <button type="button" aria-pressed={metric === "pekerjaan"} onClick={() => setMetric("pekerjaan")}>
                Pekerjaan
              </button>
              <button type="button" aria-pressed={metric === "uang"} onClick={() => setMetric("uang")}>
                Uang masuk
              </button>
            </div>
          </div>
          {metric === "pekerjaan" && (workState === "error" || datesState === "error") ? (
            <RetryBox message="Data surat dan laporan gagal dimuat" />
          ) : metric === "uang" && financeState === "error" ? (
            <RetryBox message="Data pembayaran gagal dimuat" />
          ) : metric === "pekerjaan" && !hasDates ? (
            <p className="dash-empty trend-empty">Tanggal perubahan surat dan laporan belum tercatat, jadi tren belum bisa dihitung</p>
          ) : metric === "uang" && financeState !== "ok" ? (
            <p className="dash-empty trend-empty">Data pembayaran belum tersedia untuk akun ini</p>
          ) : trendTotal === 0 ? (
            <p className="dash-empty trend-empty">
              Belum ada {metric === "uang" ? "pembayaran diterima" : "perubahan"} dalam {trendPoints.length} periode{" "}
              {granularityLabel[granularity].toLowerCase()} terakhir
            </p>
          ) : (
            <TrendChart points={trendPoints} money={metric === "uang"} unit="pekerjaan" />
          )}
        </section>

        <aside className="followup-panel" id="tindak-lanjut" aria-labelledby="followup-title" tabIndex={-1}>
          <div className="followup-head">
            <h2 id="followup-title">Perlu ditindaklanjuti</h2>
            <span className="followup-total num-col">{workState === "error" ? "?" : queue.length}</span>
          </div>
          {workState === "error" ? (
            <RetryBox message="Antrean belum bisa dibaca karena data surat dan laporan gagal dimuat" />
          ) : queue.length === 0 ? (
            <p className="followup-empty">Tidak ada yang perlu ditindaklanjuti saat ini</p>
          ) : (
            <>
              <ul className="followup-groups">
                {actions
                  .filter(item => item.count > 0)
                  .map(item => (
                    <li key={item.key}>
                      <Link href={hrefFor(item.target)}>
                        <Dot tone={item.tone} />
                        <span>{item.label}</span>
                        <strong className="num-col">{item.count}</strong>
                      </Link>
                    </li>
                  ))}
                {pendingPayments ? (
                  <li>
                    <Link href={basePath.keuangan}>
                      <Dot tone="warning" />
                      <span>Pembayaran menunggu cek</span>
                      <strong className="num-col">{pendingPayments}</strong>
                    </Link>
                  </li>
                ) : null}
              </ul>
              <ol className="followup-list">
                {queue.slice(0, 3).map(item => (
                  <li key={item.key}>
                    <span className="followup-time num-col">{waitingLabel(item.waitingDays)}</span>
                    <strong>{item.title}</strong>
                    <span className="followup-detail">
                      <Dot tone={item.tone} />
                      {item.detail}
                    </span>
                    <Link className="followup-action" href={hrefFor(item.kind)}>
                      {item.action}
                    </Link>
                  </li>
                ))}
              </ol>
              {queue.length > 3 ? (
                <button type="button" className="followup-more" onClick={showAttention}>
                  Lihat {queue.length - 3} lainnya di daftar pekerjaan
                </button>
              ) : null}
            </>
          )}
        </aside>
      </div>

      <div className="work-layout">
        <section className="dash-surface work-surface" aria-labelledby="work-title">
          <div className="work-head">
            <h2 id="work-title" className="dash-title" ref={tableHeading} tabIndex={-1}>
              Daftar pekerjaan
            </h2>
            <div className="work-tabs t-tabs" role="group" aria-label="Jenis pekerjaan" ref={workBar}>
              <span className="t-tabs-pill" aria-hidden="true" />
              {tabs.map(item => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={tab === item.key}
                  onClick={() => resetPage(setTab)(item.key)}
                >
                  {item.label} <span className="tab-count">{item.count}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="status-chips" role="group" aria-label="Filter status">
            {groups.map(item => (
              <button
                key={item.key}
                type="button"
                className="status-chip"
                aria-pressed={group === item.key}
                onClick={() => resetPage(setGroup)(item.key)}
              >
                {item.label} <span className="tab-count num-col">{item.count}</span>
              </button>
            ))}
          </div>

          <div className="work-toolbar">
            <label className="work-search">
              <span className="sr-only">Cari pekerjaan</span>
              <input
                type="search"
                autoComplete="off"
                spellCheck={false}
                placeholder="Cari perihal, penerima, atau status"
                value={query}
                onChange={e => resetPage(setQuery)(e.target.value)}
              />
            </label>
            {hasDates ? (
              <label className="work-select">
                <span className="sr-only">Rentang waktu</span>
                <select value={scope} onChange={e => resetPage(setScope)(e.target.value as TimeScope)}>
                  <option value="semua">Semua waktu</option>
                  <option value="periode">{names.current}</option>
                </select>
              </label>
            ) : null}
            <label className="work-select work-sort-mobile">
              <span className="sr-only">Urutkan daftar</span>
              <select
                value={`${sort.key}:${sort.dir}`}
                onChange={e => {
                  const [key, dir] = e.target.value.split(":") as [SortKey, SortDir];
                  setSort({ key, dir });
                  setPage(1);
                }}
              >
                <option value="prioritas:asc">Urut prioritas</option>
                {hasDates ? <option value="diperbarui:desc">Terbaru diperbarui</option> : null}
                {hasDates ? <option value="diperbarui:asc">Terlama diperbarui</option> : null}
                <option value="pekerjaan:asc">Nama A sampai Z</option>
                <option value="pekerjaan:desc">Nama Z sampai A</option>
                <option value="status:asc">Status</option>
              </select>
            </label>
            {hasFilter ? (
              <button type="button" className="button-secondary button-sm" onClick={resetFilters}>
                Reset
              </button>
            ) : null}
          </div>

          {workState === "error" ? (
            <RetryBox message="Daftar pekerjaan gagal dimuat dari database SENTRA" />
          ) : view.items.length ? (
            <div className="scroll work-scroll">
              <table className="work-table">
                <thead>
                  <tr>
                    <th scope="col">Jenis</th>
                    <SortHeader column="pekerjaan" sort={sort} onSort={onSort} />
                    <SortHeader column="status" sort={sort} onSort={onSort} />
                    {hasDates ? <SortHeader column="diperbarui" sort={sort} onSort={onSort} /> : null}
                    <th scope="col">
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {view.items.map(row => (
                    <tr key={row.key}>
                      <td className="col-kind" data-label="Jenis">{kindLabel[row.kind]}</td>
                      <td className="col-title" data-label="Pekerjaan">
                        <strong>{row.title}</strong>
                        <span>{row.party}</span>
                      </td>
                      <td className="col-status" data-label="Status">
                        <span className="status-text">
                          <Dot tone={row.tone} />
                          {row.statusLabel}
                        </span>
                        {row.syncLabel && row.syncTone ? (
                          <span className="sync-text">
                            <Dot tone={row.syncTone} />
                            {row.syncLabel}
                          </span>
                        ) : null}
                      </td>
                      {hasDates ? (
                        <td className="col-date" data-label="Diperbarui">
                          {row.updatedAt ? formatShortDate(row.updatedAt) : "Belum tercatat"}
                        </td>
                      ) : null}
                      <td className="col-action">
                        <Link href={hrefFor(row.kind)}>{row.action}</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="dash-empty work-empty">
              {hasFilter
                ? scope === "periode"
                  ? `Tidak ada pekerjaan yang cocok pada ${names.current.toLowerCase()}, coba pilih Semua waktu`
                  : "Tidak ada pekerjaan yang cocok dengan filter ini"
                : "Belum ada pekerjaan tercatat"}
            </p>
          )}

          <div className="work-foot">
            <span className="work-count" aria-live="polite">
              {view.items.length
                ? `Menampilkan ${view.start} sampai ${view.end} dari ${filtered.length} pekerjaan`
                : "Tidak ada hasil"}
            </span>
            <div className="work-pager">
              <button
                type="button"
                className="button-secondary button-sm"
                disabled={view.page <= 1}
                onClick={() => setPage(view.page - 1)}
              >
                Sebelumnya
              </button>
              <span className="pager-state">
                {view.page} dari {view.pageCount}
              </span>
              <button
                type="button"
                className="button-secondary button-sm"
                disabled={view.page >= view.pageCount}
                onClick={() => setPage(view.page + 1)}
              >
                Berikutnya
              </button>
            </div>
          </div>
        </section>

        {activity.length ? (
          <aside className="dash-surface activity-surface" aria-labelledby="activity-title">
            <h2 id="activity-title" className="dash-title">
              Aktivitas terbaru
            </h2>
            <ol className="activity-list">
              {activity.map(entry => (
                <li key={entry.id}>
                  <Dot tone={entry.tone} />
                  <div>
                    <p>{entry.text}</p>
                    <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
                  </div>
                </li>
              ))}
            </ol>
          </aside>
        ) : null}
      </div>

      <section className="dash-surface dash-status" aria-labelledby="status-title">
        <h2 id="status-title" className="dash-title">
          Ringkasan status
        </h2>
        <div className="status-grid">
          <StatusPanel
            title="Surat keluar"
            headline={letters.length}
            headlineNote="surat tercatat"
            total={letters.length}
            segments={letterSegments(letters)}
            empty="Belum ada surat tercatat"
          />
          <StatusPanel
            title="Laporan"
            headline={reports.length}
            headlineNote="laporan tercatat"
            total={reports.length}
            segments={reportSegments(reports)}
            empty="Belum ada laporan tercatat"
          />
          <StatusPanel
            title="Pengiriman ke Humanis"
            headline={sentReports}
            headlineNote={`terkirim dari ${reports.length} laporan`}
            total={reports.length}
            segments={syncSegments(reports)}
            empty="Belum ada laporan untuk dikirim"
            showPercent={false}
          />
          <div className="status-panel">
            <h3 className="dash-subtitle">Pembayaran murid</h3>
            {financeState === "error" ? (
              <p className="dash-empty">Data pembayaran gagal dimuat</p>
            ) : hasFinance ? (
              financePayments > 0 ? (
                <>
                  <p className="status-headline">
                    <strong>{financeSummary!.verifiedCount}</strong>
                    <span>diterima dari {financePayments} pembayaran</span>
                  </p>
                  <SegmentBar
                    segments={financeSegments}
                    label={`Pembayaran: sudah dibayar ${financeSummary!.verifiedCount}, menunggu cek ${financeSummary!.pendingCount}`}
                  />
                  <ul className="legend">
                    {financeSegments.map(segment => (
                      <li key={segment.key}>
                        <Dot tone={segment.tone} />
                        <span className="legend-label">{segment.label}</span>
                        <span className="legend-count">{segment.count}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="dash-note">Tagihan tercatat: {financeSummary!.totalCharges}</p>
                </>
              ) : (
                <p className="dash-empty">
                  Belum ada pembayaran tercatat dari {financeSummary!.totalCharges} tagihan
                </p>
              )
            ) : (
              <>
                <p className="dash-empty">Belum tersedia</p>
                <p className="dash-note">
                  Ringkasan muncul setelah data tagihan dapat dibaca sesuai izin Anda
                </p>
              </>
            )}
            <Link className="action-link" href={basePath.keuangan}>
              Buka loket pembayaran
            </Link>
          </div>
        </div>
      </section>
    </section>
  );
}
