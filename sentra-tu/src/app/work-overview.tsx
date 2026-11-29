"use client";

import { useState } from "react";
import Link from "next/link";
import type { Letter, Report, Role } from "@/lib/workflow";
import {
  actionItems,
  buildRows,
  dailyUpdates,
  filterRows,
  formatDateTime,
  formatPercent,
  formatShortDate,
  groupLabel,
  letterSegments,
  paginate,
  percent,
  reportSegments,
  syncSegments,
  type ActivityEntry,
  type GroupFilter,
  type KindTab,
  type RowMeta,
  type Segment,
  type Tone,
} from "@/lib/dashboard-model";
import { Printer } from "./icons";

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

export function WorkOverview({
  letters,
  reports,
  updatedAt,
  financeSummary = null,
  actorRole,
  basePath = { surat: "/surat", laporan: "/laporan", keuangan: "/keuangan" },
  rowMeta = {},
  activity = [],
}: Props) {
  const [tab, setTab] = useState<KindTab>("all");
  const [group, setGroup] = useState<GroupFilter>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const rows = buildRows(letters, reports, rowMeta);
  const hasDates = rows.some(row => row.updatedAt);
  const filtered = filterRows(rows, { tab, group, query });
  const view = paginate(filtered, page, PAGE_SIZE);
  const hasFilter = tab !== "all" || group !== "all" || query.trim().length > 0;

  const actions = actionItems(letters, reports);
  const sentReports = reports.filter(r => r.syncStatus === "SENT").length;
  const daily = dailyUpdates(rows);

  const hasFinance = Boolean(financeSummary && financeSummary.totalCharges > 0);
  const financePayments = hasFinance ? financeSummary!.verifiedCount + financeSummary!.pendingCount : 0;
  const financeSegments: Segment[] = hasFinance
    ? [
        { key: "verified", label: "Terverifikasi", count: financeSummary!.verifiedCount, tone: "success" },
        { key: "pending", label: "Menunggu verifikasi", count: financeSummary!.pendingCount, tone: "warning" },
      ]
    : [];

  const hrefFor = (kind: "surat" | "laporan") => (kind === "surat" ? basePath.surat : basePath.laporan);

  function changeTab(next: KindTab) {
    setTab(next);
    setPage(1);
  }

  function resetFilters() {
    setTab("all");
    setGroup("all");
    setQuery("");
    setPage(1);
  }

  const tabs: { key: KindTab; label: string; count: number }[] = [
    { key: "all", label: "Semua", count: rows.length },
    { key: "surat", label: "Surat", count: rows.filter(r => r.kind === "surat").length },
    { key: "laporan", label: "Laporan", count: rows.filter(r => r.kind === "laporan").length },
  ];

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
        <button type="button" className="button-secondary button-sm" onClick={() => window.print()}>
          <Printer size={15} weight="regular" aria-hidden="true" />
          <span>Cetak ringkasan</span>
        </button>
      </header>

      {actorRole === "principal" ? (
        <p role="status" className="status-banner">
          Mode pengawasan Kepala Sekolah menampilkan ringkasan surat, laporan TU, dan rekap keuangan agregat secara hanya baca sementara persetujuan resmi laporan dilakukan melalui Humanis Insight
        </p>
      ) : null}

      <section className="dash-surface dash-actions" aria-labelledby="actions-title">
        <h2 id="actions-title" className="dash-title">
          Perlu tindakan
        </h2>
        <ul className="action-strip">
          {actions.map(item => (
            <li key={item.key} className="action-item">
              <span className="action-label">
                {item.count > 0 ? <Dot tone={item.tone} /> : null}
                {item.label}
              </span>
              <strong className="action-count">{item.count}</strong>
              <span className="action-caption">{item.caption}</span>
              <Link className="action-link" href={hrefFor(item.target)}>
                {item.cta}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="dash-surface dash-status" aria-labelledby="status-title">
        <h2 id="status-title" className="sr-only">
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
            title="Laporan TU"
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
        </div>
      </section>

      <section className="dash-surface dash-support" aria-labelledby="support-title">
        <h2 id="support-title" className="sr-only">
          Keuangan dan pembaruan harian
        </h2>
        <div className="support-grid">
          <div className="status-panel">
            <h3 className="dash-subtitle">Keuangan siswa</h3>
            {hasFinance ? (
              financePayments > 0 ? (
                <>
                  <p className="status-headline">
                    <strong>{financeSummary!.verifiedCount}</strong>
                    <span>terverifikasi dari {financePayments} pembayaran</span>
                  </p>
                  <SegmentBar
                    segments={financeSegments}
                    label={`Pembayaran: terverifikasi ${financeSummary!.verifiedCount}, menunggu ${financeSummary!.pendingCount}`}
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
              Buka keuangan siswa
            </Link>
          </div>

          {daily ? (
            <div className="status-panel">
              <h3 className="dash-subtitle">Pembaruan per hari</h3>
              <p className="status-headline">
                <strong>{daily.total}</strong>
                <span>pembaruan dalam 7 hari sampai {daily.endLabel}</span>
              </p>
              <div
                className="mini-bars"
                role="img"
                aria-label={`Pembaruan surat dan laporan per hari: ${daily.points
                  .map(p => `${p.label} ${p.value}`)
                  .join(", ")}`}
              >
                {daily.points.map(point => {
                  const max = Math.max(1, ...daily.points.map(p => p.value));
                  return (
                    <div key={point.key} className="mini-bar">
                      <span className="mini-value">{point.value}</span>
                      <span className="mini-track">
                        <span className="mini-fill" style={{ height: `${(point.value / max) * 100}%` }} />
                      </span>
                      <span className="mini-label">{point.label}</span>
                    </div>
                  );
                })}
              </div>
              <p className="dash-note">Satuan: surat dan laporan yang berubah status</p>
            </div>
          ) : null}
        </div>
      </section>

      <div className="work-layout">
        <section className="dash-surface work-surface" aria-labelledby="work-title">
          <div className="work-head">
            <h2 id="work-title" className="dash-title">
              Daftar pekerjaan
            </h2>
            <div className="work-tabs" role="group" aria-label="Jenis pekerjaan">
              {tabs.map(item => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={tab === item.key}
                  onClick={() => changeTab(item.key)}
                >
                  {item.label} <span className="tab-count">{item.count}</span>
                </button>
              ))}
            </div>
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
                onChange={e => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="work-select">
              <span className="sr-only">Filter status</span>
              <select
                value={group}
                onChange={e => {
                  setGroup(e.target.value as GroupFilter);
                  setPage(1);
                }}
              >
                {(Object.keys(groupLabel) as GroupFilter[]).map(key => (
                  <option key={key} value={key}>
                    {groupLabel[key]}
                  </option>
                ))}
              </select>
            </label>
            {hasFilter ? (
              <button type="button" className="button-secondary button-sm" onClick={resetFilters}>
                Reset
              </button>
            ) : null}
          </div>

          {view.items.length ? (
            <div className="scroll">
              <table className="work-table">
                <thead>
                  <tr>
                    <th scope="col">Jenis</th>
                    <th scope="col">Pekerjaan</th>
                    <th scope="col">Status</th>
                    {hasDates ? <th scope="col">Diperbarui</th> : null}
                    <th scope="col">
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {view.items.map(row => (
                    <tr key={row.key}>
                      <td className="col-kind">{kindLabel[row.kind]}</td>
                      <td className="col-title">
                        <strong>{row.title}</strong>
                        <span>{row.party}</span>
                      </td>
                      <td className="col-status">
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
                        <td className="col-date">{row.updatedAt ? formatShortDate(row.updatedAt) : ""}</td>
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
              {hasFilter ? "Tidak ada pekerjaan yang cocok dengan filter ini" : "Belum ada pekerjaan tercatat"}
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
    </section>
  );
}
