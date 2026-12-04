"use client";

import { useState } from "react";
import type { Actor, Letter, Report, LetterAudit } from "@/lib/workflow";
import {
  LETTER_ACTION_LABEL,
  NAME_UNAVAILABLE,
  type ClientActor,
  type LetterTimelineEntry,
  type PublicLetter,
  type PublicReport,
  type ReportVersionEntry,
} from "@/lib/public-dto";
import { isTuHead } from "@/lib/roles";
import { formatRupiah } from "@/lib/ui-labels";
import { ScrollReveal } from "./motion-system";

type LetterItem = PublicLetter | Letter;
type ReportItem = PublicReport | Report;

type LetterDetailResponse = {
  letter: LetterItem;
  timeline?: LetterTimelineEntry[];
  history?: LetterAudit[];
};

type ReportDetailResponse = {
  report: ReportItem;
  versions?: ReportVersionEntry[];
};

function isOwnItem(item: { isMine?: boolean; authorId?: string }, actor: Actor | ClientActor): boolean {
  if (typeof item.isMine === "boolean") return item.isMine;
  return "subject" in actor && typeof item.authorId === "string" && item.authorId === actor.subject;
}

function formatWibDateTime(value: string | Date | null | undefined): string {
  if (!value) return "Waktu tidak tercatat";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "Waktu tidak tercatat";
  return `${new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(d)} WIB`;
}

const letterStatusBadge: Record<Letter["status"], { label: string; cls: string }> = {
  DRAFT: { label: "Draf", cls: "badge-neutral" },
  SUBMITTED: { label: "Menunggu verifikasi", cls: "badge-warning" },
  VERIFIED: { label: "Terverifikasi", cls: "badge-success" },
};

const reportStatusBadge: Record<Report["status"], { label: string; cls: string }> = {
  DRAFT: { label: "Draf", cls: "badge-neutral" },
  SUBMITTED: { label: "Menunggu keputusan", cls: "badge-warning" },
  REVISION: { label: "Perlu revisi", cls: "badge-danger" },
  APPROVED: { label: "Disetujui", cls: "badge-success" },
};

const syncStatusBadge: Record<Report["syncStatus"], { label: string; cls: string }> = {
  LOCAL: { label: "Lokal", cls: "badge-neutral" },
  PENDING: { label: "Menunggu kirim", cls: "badge-info" },
  SENT: { label: "Terkirim", cls: "badge-success" },
  FAILED: { label: "Gagal sinkron", cls: "badge-danger" },
};

export function Dashboard({
  actor,
  letters,
  reports,
  tab,
}: {
  actor: Actor | ClientActor;
  letters: LetterItem[];
  reports: ReportItem[];
  tab: "surat" | "laporan";
}) {
  const [letterList, setLetterList] = useState<LetterItem[]>(letters);
  const [reportList, setReportList] = useState<ReportItem[]>(reports);
  const [subject, setSubject] = useState("");
  const [recipient, setRecipient] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<LetterDetailResponse | null>(null);
  const [reportDetail, setReportDetail] = useState<ReportDetailResponse | null>(null);

  async function api(path: string, method = "GET", body?: unknown) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const resp = await fetch(`/api/${path}`, {
        method,
        headers: { "content-type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const x = await resp.json();
      if (!resp.ok) throw Error(x.error || "Permintaan belum berhasil diproses, coba ulangi sesaat lagi");
      return x;
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message.replace(/\.+$/, "")
          : "Terjadi gangguan sambungan, periksa jaringan lalu coba lagi",
      );
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function refresh() {
    const [a, b] = await Promise.all([api("letters"), api("reports")]);
    if (a) setLetterList(a);
    if (b) setReportList(b);
  }

  const visibleLetters = letterList.filter(item => {
    if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (q && !item.subject.toLowerCase().includes(q) && !item.recipient.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  return (
    <div className="module-stack">
      {tab === "surat" ? (
        <div className="page-head">
          <div>
            <h1>Surat keluar</h1>
            <p className="sub-meta-line">Susun draf surat dinas dan kirim ke Kepala TU untuk pemeriksaan</p>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="alert-banner">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="status-banner">
          {notice}
        </p>
      ) : null}

      {tab === "surat" ? (
        <>
          <section className="card">
            <div className="card-head">
              <h2>Buat draf surat</h2>
              <span className="badge badge-info">Draf ke Verifikasi</span>
            </div>
            {actor.role === "tu_staff" ? (
              <form
                className="form-grid"
                onSubmit={async e => {
                  e.preventDefault();
                  if (await api("letters", "POST", { subject, recipient })) {
                    setSubject("");
                    setRecipient("");
                    await refresh();
                    setNotice("Draf surat berhasil disimpan");
                  }
                }}
              >
                <label>
                  Perihal
                  <input
                    required
                    maxLength={160}
                    autoComplete="off"
                    aria-describedby="hint-perihal"
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    placeholder="Contoh: Undangan rapat koordinasi"
                  />
                  <span id="hint-perihal" className="field-hint">
                    Tuliskan pokok isi surat secara ringkas
                  </span>
                </label>
                <label>
                  Penerima
                  <input
                    required
                    maxLength={120}
                    autoComplete="organization"
                    aria-describedby="hint-penerima"
                    value={recipient}
                    onChange={e => setRecipient(e.target.value)}
                    placeholder="Contoh: Komite sekolah"
                  />
                  <span id="hint-penerima" className="field-hint">
                    Nama instansi, unit, atau pihak tujuan surat
                  </span>
                </label>
                <div className="form-actions">
                  <button type="submit" disabled={busy}>
                    {busy ? "Menyimpan" : "Buat draf"}
                  </button>
                </div>
              </form>
            ) : (
              <p className="empty-state">
                {actor.role === "principal"
                  ? "Mode pengawasan Kepala Sekolah menampilkan status surat keluar secara hanya baca tanpa aksi perubahan"
                  : "Pembuatan draf hanya untuk Staff TU karena Kepala TU meninjau surat yang sudah diajukan"}
              </p>
            )}
          </section>

          <ScrollReveal>
            <section className="card">
              <div className="card-head">
                <h2>Daftar surat</h2>
                <div className="toolbar-inline">
                  <select
                    aria-label="Filter status surat"
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value)}
                  >
                    <option value="ALL">Semua status</option>
                    <option value="DRAFT">Draf</option>
                    <option value="SUBMITTED">Menunggu verifikasi</option>
                    <option value="VERIFIED">Terverifikasi</option>
                  </select>
                  <input
                    type="search"
                    autoComplete="off"
                    aria-label="Cari surat"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Cari perihal atau penerima"
                  />
                </div>
              </div>

              {visibleLetters.length ? (
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Perihal</th>
                        <th>Penerima</th>
                        <th>Status</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleLetters.map(x => {
                        const badge = letterStatusBadge[x.status];
                        return (
                          <tr key={x.id}>
                            <td>
                              <strong>{x.subject}</strong>
                            </td>
                            <td>{x.recipient}</td>
                            <td>
                              <span className={`badge ${badge.cls}`}>{badge.label}</span>
                            </td>
                            <td>
                              <div className="action-group">
                                <button
                                  type="button"
                                  className="button-secondary button-sm"
                                  disabled={busy}
                                  onClick={async () => setDetail(await api(`letters/${x.id}`))}
                                >
                                  Detail
                                </button>
                                {actor.role === "tu_staff" &&
                                isOwnItem(x, actor) &&
                                x.status === "DRAFT" ? (
                                  <button
                                    type="button"
                                    className="button-sm"
                                    disabled={busy}
                                    onClick={async () => {
                                      if (await api(`letters/${x.id}/submit`, "POST")) {
                                        await refresh();
                                        setNotice("Surat diajukan untuk diperiksa");
                                      }
                                    }}
                                  >
                                    Ajukan
                                  </button>
                                ) : null}
                                {isTuHead(actor.role) && x.status === "SUBMITTED" ? (
                                  <button
                                    type="button"
                                    className="button-sm"
                                    disabled={busy}
                                    onClick={async () => {
                                      if (await api(`letters/${x.id}/verify`, "POST")) {
                                        await refresh();
                                        setNotice("Surat berhasil diverifikasi");
                                      }
                                    }}
                                  >
                                    Verifikasi
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="empty-state">Belum ada surat yang sesuai dengan filter ini</p>
              )}
            </section>
          </ScrollReveal>

          {detail ? (
            <section className="card">
              <div className="card-head">
                <h2>Detail: {detail.letter.subject}</h2>
                <button
                  type="button"
                  className="button-secondary button-sm"
                  onClick={() => setDetail(null)}
                >
                  Tutup
                </button>
              </div>
              <p>
                <strong>Penerima:</strong> {detail.letter.recipient} · <strong>Status:</strong>{" "}
                <span className={`badge ${letterStatusBadge[detail.letter.status].cls}`}>
                  {letterStatusBadge[detail.letter.status].label}
                </span>
              </p>
              <h3>Riwayat tindakan</h3>
              <ol className="audit-list">
                {(detail.timeline ??
                  (detail.history ?? []).map(ev => ({
                    action: ev.action,
                    label: LETTER_ACTION_LABEL[ev.action] ?? "Tindakan tercatat",
                    actorLabel: ev.actorName?.trim() || NAME_UNAVAILABLE,
                    at: new Date(ev.createdAt).toISOString(),
                  }))).map((entry, i) => (
                  <li key={`${entry.action}-${entry.at}-${i}`}>
                    <strong>{entry.label}</strong> oleh {entry.actorLabel} pada{" "}
                    {formatWibDateTime(entry.at)}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </>
      ) : (
        <>
          <section className="card">
            <div className="card-head">
              <h2>Laporan dari data TU</h2>
              {actor.role === "tu_staff" || isTuHead(actor.role) ? (
                <div className="action-group">
                  {actor.role === "tu_staff" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        if (await api("reports", "POST")) {
                          await refresh();
                          setNotice("Draf laporan baru berhasil dibuat");
                        }
                      }}
                    >
                      Buat laporan
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="button-secondary"
                    disabled={
                      busy ||
                      !reportList.some(
                        x => x.syncStatus === "PENDING" || x.syncStatus === "FAILED",
                      )
                    }
                    onClick={async () => {
                      if (await api("integration/outbox", "POST")) {
                        await refresh();
                        setNotice("Laporan dikirim ke Kepala Sekolah");
                      }
                    }}
                  >
                    Kirim ke Kepala Sekolah
                  </button>
                </div>
              ) : null}
            </div>
            <p className="muted" style={{ margin: 0 }}>
              Ringkasan surat terverifikasi dan diajukan dihitung otomatis saat draf dibuat,
              sementara peninjauan Kepala Sekolah dilakukan lewat portal Humanis
            </p>
          </section>

          <ScrollReveal>
            <section className="card">
              <div className="card-head">
                <h2>Versi laporan</h2>
                <span className="badge badge-info">{reportList.length} laporan</span>
              </div>

              {reportList.length ? (
                <div className="report-grid">
                  {reportList.map(x => {
                    const statusInfo = reportStatusBadge[x.status];
                    const syncInfo = syncStatusBadge[x.syncStatus];
                    return (
                      <article className="report-item" key={x.id}>
                        <div className="report-item-head">
                          <strong>Versi {x.version}</strong>
                          <div className="action-group">
                            <span className={`badge ${statusInfo.cls}`}>{statusInfo.label}</span>
                            <span className={`badge ${syncInfo.cls}`}>{syncInfo.label}</span>
                          </div>
                        </div>
                        <p className="muted" style={{ margin: 0 }}>
                          Terverifikasi:{" "}
                          <strong className="tabular">{x.summary.verifiedLetters}</strong> ·
                          Diajukan:{" "}
                          <strong className="tabular">{x.summary.submittedLetters}</strong>
                        </p>
                        {x.summary.financeMonth && x.summary.financeTotals ? (
                          <p className="muted" style={{ margin: 0 }}>
                            Pembiayaan{" "}
                            <strong className="tabular">{x.summary.financeMonth}</strong> ·
                            Capaian:{" "}
                            <strong className="tabular">
                              {x.summary.financeTotals.percentText}
                            </strong>{" "}
                            · Sudah dibayar:{" "}
                            <strong className="tabular">
                              {formatRupiah(x.summary.financeTotals.received)}
                            </strong>
                          </p>
                        ) : null}
                        {x.feedback ? (
                          <p className="muted" style={{ margin: 0 }}>
                            <strong>Catatan:</strong> {x.feedback.replace(/\.+$/, "")}
                          </p>
                        ) : null}
                        <div className="action-group" style={{ marginTop: "0.35rem" }}>
                          <button
                            type="button"
                            className="button-secondary button-sm"
                            disabled={busy}
                            onClick={async () => setReportDetail(await api(`reports/${x.id}`))}
                          >
                            Lihat riwayat versi
                          </button>
                          {actor.role === "tu_staff" &&
                          isOwnItem(x, actor) &&
                          ["DRAFT", "REVISION"].includes(x.status) ? (
                            <button
                              type="button"
                              className="button-sm"
                              disabled={busy}
                              onClick={async () => {
                                if (await api(`reports/${x.id}/submit`, "POST")) {
                                  await refresh();
                                  setNotice("Laporan diajukan untuk peninjauan");
                                }
                              }}
                            >
                              Ajukan review
                            </button>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="empty-state">Belum ada laporan TU yang dibuat</p>
              )}

              {reportDetail ? (
                <div style={{ marginTop: "1rem" }}>
                  <div className="card-head">
                    <h3>Riwayat versi</h3>
                    <button
                      type="button"
                      className="button-secondary button-sm"
                      onClick={() => setReportDetail(null)}
                    >
                      Tutup
                    </button>
                  </div>
                  {reportDetail.versions && reportDetail.versions.length > 0 ? (
                    <ol className="audit-list">
                      {reportDetail.versions.map(v => {
                        const badge = reportStatusBadge[v.status];
                        return (
                          <li key={v.version}>
                            <div className="action-group" style={{ marginBottom: "0.2rem" }}>
                              <strong>Versi {v.version}</strong>
                              <span className={`badge ${badge.cls}`}>{v.statusLabel}</span>
                              {v.at ? <span className="muted">{formatWibDateTime(v.at)}</span> : null}
                            </div>
                            <p className="muted" style={{ margin: 0 }}>
                              Terverifikasi:{" "}
                              <strong className="tabular">{v.summary.verifiedLetters}</strong> ·
                              Diajukan:{" "}
                              <strong className="tabular">{v.summary.submittedLetters}</strong>
                              {v.summary.financeMonth && v.summary.financeTotals ? (
                                <>
                                  {" "}· Pembiayaan{" "}
                                  <strong className="tabular">{v.summary.financeMonth}</strong> (
                                  {v.summary.financeTotals.percentText},{" "}
                                  {formatRupiah(v.summary.financeTotals.received)})
                                </>
                              ) : null}
                            </p>
                            {v.feedback ? (
                              <p className="muted" style={{ margin: "0.15rem 0 0" }}>
                                <strong>Catatan:</strong> {v.feedback.replace(/\.+$/, "")}
                              </p>
                            ) : null}
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className="empty-state">Belum ada riwayat versi yang tercatat</p>
                  )}
                </div>
              ) : null}
            </section>
          </ScrollReveal>
        </>
      )}
    </div>
  );
}
