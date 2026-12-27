"use client";

import { useEffect, useState, type DragEvent } from "react";
import Link from "next/link";
import type { Role } from "@/lib/workflow";
import "./finance-import.css";

type ImportRowError = {
  sheet: string;
  row: number;
  column: string;
  message: string;
};

type ImportSummary = {
  tarifCount: number;
  tagihanCount: number;
  pembayaranCount: number;
  pembayaranSkippedExisting: number;
  alokasiCount: number;
  saldoAwalCount: number;
  errorCount: number;
  matchedStudents: number;
  totalReferencedNis: number;
};

type PreviewResult = {
  mode: "preview";
  canCommit: boolean;
  summary: ImportSummary;
  errors: ImportRowError[];
};

type CommitResult = {
  mode: "commit";
  batchId: string;
  summary: ImportSummary;
  imported: {
    tarifSaved: number;
    tagihanSaved: number;
    pembayaranSaved: number;
    alokasiSaved: number;
    saldoAwalSaved: number;
  };
};

type SubmitResult = {
  mode: "submit";
  batchId: string;
  summary: ImportSummary;
};

type AuditHistoryRow = {
  id: string;
  batchId: string;
  action: string;
  actorId: string;
  createdAt: string;
};

const SHEETS = ["Tarif", "Tagihan", "Pembayaran", "Alokasi", "Saldo_Awal", "Panduan"] as const;
const CSV_SHEETS = ["Tarif", "Tagihan", "Pembayaran", "Alokasi", "Saldo_Awal"] as const;

const ACTION_LABEL: Record<string, { label: string; cls: string }> = {
  FINANCE_IMPORT_COMMITTED: { label: "Disetujui & Diimpor", cls: "badge-success" },
  FINANCE_IMPORT_SUBMITTED: { label: "Diajukan Staff TU", cls: "badge-warning" },
  FINANCE_IMPORT_REJECTED: { label: "Ditolak Verifikator", cls: "badge-danger" },
};

export function FinanceImportClient({ role }: { role: Role }) {
  const isPrincipal = role === "principal";
  const canUpload = role === "tu_staff" || role === "tu_head" || role === "tu_verifier" || role === "admin";
  const canApproveCommit = role === "tu_head" || role === "tu_verifier" || role === "admin";

  const [file, setFile] = useState<File | null>(null);
  const [csvSheet, setCsvSheet] = useState<(typeof CSV_SHEETS)[number]>("Tagihan");
  const [dragging, setDragging] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [submitted, setSubmitted] = useState<SubmitResult | null>(null);
  const [committed, setCommitted] = useState<CommitResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<AuditHistoryRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const isCsvFile = Boolean(file?.name.toLowerCase().endsWith(".csv"));
  const activeStep = committed || submitted ? 4 : preview ? 3 : file ? 2 : 1;

  async function loadHistory() {
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/finance/import", { cache: "no-store" });
      if (res.ok) {
        const body = (await res.json()) as { history?: AuditHistoryRow[] };
        if (Array.isArray(body.history)) setHistory(body.history);
      }
    } finally {
      setLoadingHistory(false);
    }
  }

  useEffect(() => {
    void loadHistory();
  }, []);

  function pickFile(next: File | null) {
    setFile(next);
    setPreview(null);
    setSubmitted(null);
    setCommitted(null);
    setConfirmed(false);
    setErrorMsg(null);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (!canUpload) return;
    const dropped = e.dataTransfer.files?.[0] ?? null;
    if (dropped) pickFile(dropped);
  }

  function downloadValidationCsv() {
    if (!preview) return;
    const header = ["Sheet", "Baris", "Kolom", "Pesan_Error"];
    const rows = preview.errors.length
      ? preview.errors.map((e) => [e.sheet, String(e.row), e.column, e.message])
      : [["SEMUA", "-", "-", "Validasi lulus tanpa error"]];
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const csv = [header.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Hasil-Validasi-Impor-Keuangan-SENTRA.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function submit(mode: "preview" | "submit" | "commit" | "reject") {
    if (mode !== "reject" && !file) {
      setErrorMsg("Pilih file Excel (.xlsx) atau CSV (.csv) terlebih dahulu.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    if (mode === "preview") {
      setCommitted(null);
      setSubmitted(null);
      setConfirmed(false);
    }
    try {
      const form = new FormData();
      form.append("mode", mode);
      if (file) form.append("file", file);
      if (isCsvFile) form.append("csvSheet", csvSheet);
      const res = await fetch("/api/finance/import", {
        method: "POST",
        headers: { "x-requested-with": "XMLHttpRequest" },
        body: form,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(body?.error ?? "Gagal memproses file impor keuangan.");
        return;
      }
      if (mode === "preview") setPreview(body as PreviewResult);
      else if (mode === "submit") {
        setSubmitted(body as SubmitResult);
        setPreview(null);
        setConfirmed(false);
        await loadHistory();
      } else if (mode === "commit") {
        setCommitted(body as CommitResult);
        setPreview(null);
        setConfirmed(false);
        await loadHistory();
      } else if (mode === "reject") {
        setPreview(null);
        setConfirmed(false);
        await loadHistory();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fin-imp-shell">
      <div className="fin-imp-hero">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.25rem" }}>
            <h2 style={{ margin: 0 }}>Impor Data Keuangan Sekolah (XLSX / CSV)</h2>
            <span className={`badge ${isPrincipal ? "badge-info" : canApproveCommit ? "badge-success" : "badge-warning"}`}>
              {isPrincipal ? "Kepala Sekolah · Read-Only" : canApproveCommit ? "Kepala TU · Verifikator" : "Staff TU · Pengunggah"}
            </span>
          </div>
          <p>
            {isPrincipal
              ? "Anda dapat mengunduh template resmi dan memantau riwayat impor keuangan. Pengunggahan dan persetujuan hanya dilakukan oleh Staff TU & Kepala TU."
              : canApproveCommit
                ? "Anda berwenang memvalidasi, menyetujui, menolak, dan mengimpor data keuangan resmi secara atomik."
                : "Anda dapat mengunduh template, mengunggah file XLSX/CSV, memvalidasi, dan mengajukan persetujuan impor ke Kepala TU."}
          </p>
        </div>
        <div className="action-group">
          <Link href="/keuangan" className="button-secondary">
            Kembali ke Loket
          </Link>
          <a href="/api/finance/import/template" className="button">
            Unduh Template XLSX
          </a>
        </div>
      </div>

      {canUpload ? (
        <>
          <div className="fin-imp-steps" aria-label="Tahapan impor data keuangan">
            {[
              { n: 1, label: "Unduh Template" },
              { n: 2, label: "Unggah XLSX/CSV" },
              { n: 3, label: "Validasi & Preview" },
              { n: 4, label: canApproveCommit ? "Setujui & Impor" : "Ajukan Persetujuan" },
            ].map((s) => (
              <div
                key={s.n}
                className={`fin-imp-step${activeStep === s.n ? " is-active" : activeStep > s.n ? " is-done" : ""}`}
              >
                <span className="fin-imp-step-num">{activeStep > s.n ? "✓" : s.n}</span>
                <span>{s.label}</span>
              </div>
            ))}
          </div>

          <section className="fin-imp-card">
            <div className="card-head" style={{ marginBottom: 0 }}>
              <h2>Unggah File Keuangan Resmi (.xlsx atau .csv)</h2>
              <span className="badge badge-info">Maks. 5 MB · XLSX / CSV</span>
            </div>

            <div className="fin-imp-sheets" aria-label="Sheet resmi yang didukung">
              {SHEETS.map((s) => (
                <span key={s} className="fin-imp-sheet-tag">
                  Sheet: {s}
                </span>
              ))}
            </div>

            <div
              className={`fin-imp-dropzone${dragging ? " is-dragging" : ""}${file ? " has-file" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <input
                type="file"
                accept=".xlsx,.csv"
                aria-label="Pilih file Excel atau CSV keuangan"
                onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
              />
              <svg
                width="30"
                height="30"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ color: "var(--hi-blue)" }}
                aria-hidden="true"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <path d="M12 18v-6" />
                <path d="m9 15 3-3 3 3" />
              </svg>
              {file ? (
                <>
                  <span className="fin-imp-file-pill">
                    {file.name} ({(file.size / 1024).toFixed(1)} KB)
                  </span>
                  <span className="muted" style={{ fontSize: "12.5px" }}>
                    Klik atau seret file lain untuk mengganti
                  </span>
                </>
              ) : (
                <>
                  <strong style={{ fontSize: "0.94rem", color: "var(--ink)" }}>
                    Klik untuk memilih atau seret file .xlsx / .csv ke area ini
                  </strong>
                  <span className="muted" style={{ fontSize: "12.5px" }}>
                    NIS wajib teks · Tidak membuat siswa baru · Anti double-counting Saldo Awal &amp; Tagihan
                  </span>
                </>
              )}
            </div>

            {isCsvFile ? (
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                <label htmlFor="csv-sheet-select" style={{ fontSize: "13px", fontWeight: 600 }}>
                  Target Sheet CSV:
                </label>
                <select
                  id="csv-sheet-select"
                  value={csvSheet}
                  onChange={(e) => setCsvSheet(e.target.value as (typeof CSV_SHEETS)[number])}
                  style={{ minHeight: 36, padding: "0.3rem 0.65rem", borderRadius: "var(--radius-md)", border: "1px solid var(--border-strong)" }}
                >
                  {CSV_SHEETS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            ) : null}

            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
              <span className="muted" style={{ fontSize: "12.5px" }}>
                Seluruh baris divalidasi terlebih dahulu sebelum data disimpan ke database.
              </span>
              <div className="action-group">
                {file ? (
                  <button type="button" className="button-secondary" disabled={busy} onClick={() => pickFile(null)}>
                    Reset File
                  </button>
                ) : null}
                <button type="button" disabled={!file || busy} onClick={() => void submit("preview")}>
                  {busy ? "Memvalidasi…" : "Validasi & Preview"}
                </button>
              </div>
            </div>

            {errorMsg ? (
              <div role="alert" className="alert-banner">
                {errorMsg}
              </div>
            ) : null}
          </section>
        </>
      ) : null}

      {preview ? (
        <section className="fin-imp-card">
          <div className="card-head" style={{ marginBottom: 0 }}>
            <h2>Hasil Validasi &amp; Preview</h2>
            <div className="action-group">
              <button type="button" className="button-secondary button-sm" onClick={downloadValidationCsv}>
                Unduh Hasil Validasi (CSV)
              </button>
              <span className={`badge ${preview.canCommit ? "badge-success" : "badge-danger"}`}>
                {preview.canCommit ? "Siap Diproses" : `${preview.summary.errorCount} Error Ditemukan`}
              </span>
            </div>
          </div>

          <div className="fin-imp-kpis">
            <div className="fin-imp-kpi"><span>Tarif</span><strong>{preview.summary.tarifCount}</strong></div>
            <div className="fin-imp-kpi"><span>Tagihan</span><strong>{preview.summary.tagihanCount}</strong></div>
            <div className="fin-imp-kpi"><span>Pembayaran</span><strong>{preview.summary.pembayaranCount}</strong></div>
            <div className="fin-imp-kpi"><span>Alokasi</span><strong>{preview.summary.alokasiCount}</strong></div>
            <div className="fin-imp-kpi"><span>Saldo Awal</span><strong>{preview.summary.saldoAwalCount}</strong></div>
            <div className="fin-imp-kpi">
              <span>NIS Cocok</span>
              <strong>{preview.summary.matchedStudents} / {preview.summary.totalReferencedNis}</strong>
            </div>
          </div>

          {preview.summary.pembayaranSkippedExisting > 0 ? (
            <p className="muted" style={{ margin: 0, fontSize: "0.86rem" }}>
              {preview.summary.pembayaranSkippedExisting} baris pembayaran dengan referensi yang sudah tercatat akan dilewati otomatis (idempoten).
            </p>
          ) : null}

          {preview.errors.length > 0 ? (
            <div className="fin-imp-table-wrap">
              <table className="fin-imp-table">
                <thead>
                  <tr>
                    <th>Sheet</th>
                    <th>Baris</th>
                    <th>Kolom</th>
                    <th>Pesan Error</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.errors.map((err, idx) => (
                    <tr key={`${err.sheet}-${err.row}-${err.column}-${idx}`}>
                      <td><span className="badge badge-neutral">{err.sheet}</span></td>
                      <td style={{ fontVariantNumeric: "tabular-nums" }}>{err.row}</td>
                      <td><code>{err.column}</code></td>
                      <td>{err.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="fin-imp-confirm">
              <label>
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                <span>Data ini merupakan dokumen keuangan resmi yang telah diverifikasi pihak sekolah.</span>
              </label>
              <div className="action-group">
                {canApproveCommit ? (
                  <>
                    <button
                      type="button"
                      className="button-danger"
                      disabled={busy}
                      onClick={() => void submit("reject")}
                    >
                      Tolak Pengajuan
                    </button>
                    <button
                      type="button"
                      disabled={busy || !confirmed}
                      onClick={() => void submit("commit")}
                    >
                      {busy ? "Mengimpor…" : "Setujui & Impor ke Database"}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busy || !confirmed}
                    onClick={() => void submit("submit")}
                  >
                    {busy ? "Mengajukan…" : "Ajukan Persetujuan Kepala TU"}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      ) : null}

      {submitted ? (
        <section className="fin-imp-success" role="status">
          <strong style={{ fontSize: "1rem" }}>Pengajuan Impor Tercatat ({submitted.batchId})</strong>
          <p style={{ margin: 0, fontSize: "0.9rem" }}>
            Validasi lulus tanpa error dan tercatat pada audit trail. Menunggu persetujuan Kepala TU / Verifikator TU untuk commit ke database.
          </p>
        </section>
      ) : null}

      {committed ? (
        <section className="fin-imp-success" role="status">
          <strong style={{ fontSize: "1rem" }}>Impor Keuangan Berhasil ({committed.batchId})</strong>
          <p style={{ margin: 0, fontSize: "0.9rem" }}>
            Tarif: <strong>{committed.imported.tarifSaved}</strong> · Tagihan baru:{" "}
            <strong>{committed.imported.tagihanSaved}</strong> · Pembayaran baru:{" "}
            <strong>{committed.imported.pembayaranSaved}</strong> · Alokasi:{" "}
            <strong>{committed.imported.alokasiSaved}</strong> · Saldo awal:{" "}
            <strong>{committed.imported.saldoAwalSaved}</strong>
          </p>
        </section>
      ) : null}

      <section className="fin-imp-card">
        <div className="card-head" style={{ marginBottom: 0 }}>
          <h2>Riwayat Impor &amp; Audit Trail</h2>
          <span className="badge badge-neutral">{history.length} catatan</span>
        </div>
        {loadingHistory ? (
          <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>Memuat riwayat impor…</p>
        ) : history.length === 0 ? (
          <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>
            Belum ada riwayat impor data keuangan resmi. Data demo tidak pernah tercatat sebagai impor resmi.
          </p>
        ) : (
          <div className="fin-imp-table-wrap">
            <table className="fin-imp-table">
              <thead>
                <tr>
                  <th>Batch ID</th>
                  <th>Status</th>
                  <th>Aktor</th>
                  <th>Waktu (WIB)</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => {
                  const meta = ACTION_LABEL[row.action] ?? { label: row.action, cls: "badge-neutral" };
                  return (
                    <tr key={row.id}>
                      <td><code>{row.batchId}</code></td>
                      <td><span className={`badge ${meta.cls}`}>{meta.label}</span></td>
                      <td>{row.actorId}</td>
                      <td style={{ fontVariantNumeric: "tabular-nums" }}>
                        {new Date(row.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
