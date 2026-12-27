"use client";

import { useState, type DragEvent } from "react";
import Link from "next/link";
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

const SHEETS = ["Tarif", "Tagihan", "Pembayaran", "Alokasi", "Saldo_Awal", "Panduan"] as const;

export function FinanceImportClient() {
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [committed, setCommitted] = useState<CommitResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeStep = committed ? 4 : preview ? 3 : file ? 2 : 1;

  function pickFile(next: File | null) {
    setFile(next);
    setPreview(null);
    setCommitted(null);
    setConfirmed(false);
    setErrorMsg(null);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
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

  async function submit(mode: "preview" | "commit") {
    if (!file) {
      setErrorMsg("Pilih file Excel (.xlsx) terlebih dahulu.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    if (mode === "preview") {
      setCommitted(null);
      setConfirmed(false);
    }
    try {
      const form = new FormData();
      form.append("mode", mode);
      form.append("file", file);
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
      else {
        setCommitted(body as CommitResult);
        setPreview(null);
        setConfirmed(false);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fin-imp-shell">
      <div className="fin-imp-hero">
        <div>
          <h2>Impor Data Keuangan Sekolah (XLSX)</h2>
          <p>
            Migrasi tarif, tagihan, pembayaran, alokasi, dan saldo awal secara tervalidasi, atomik, dan idempoten.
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

      <div className="fin-imp-steps" aria-label="Tahapan impor data keuangan">
        {[
          { n: 1, label: "Unduh Template" },
          { n: 2, label: "Unggah XLSX" },
          { n: 3, label: "Validasi & Preview" },
          { n: 4, label: "Persetujuan & Impor" },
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
          <h2>Unggah File Excel Resmi (.xlsx)</h2>
          <span className="badge badge-info">Maks. 5 MB · Format .xlsx</span>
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
            accept=".xlsx"
            aria-label="Pilih file Excel keuangan (.xlsx)"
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
                Klik untuk memilih atau seret file .xlsx ke area ini
              </strong>
              <span className="muted" style={{ fontSize: "12.5px" }}>
                NIS wajib berupa teks · Tidak membuat siswa baru · Tidak menimpa pembayaran terverifikasi
              </span>
            </>
          )}
        </div>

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

      {preview ? (
        <section className="fin-imp-card">
          <div className="card-head" style={{ marginBottom: 0 }}>
            <h2>Hasil Validasi &amp; Preview</h2>
            <div className="action-group">
              <button type="button" className="button-secondary button-sm" onClick={downloadValidationCsv}>
                Unduh Hasil Validasi (CSV)
              </button>
              <span className={`badge ${preview.canCommit ? "badge-success" : "badge-danger"}`}>
                {preview.canCommit ? "Siap Diimpor" : `${preview.summary.errorCount} Error Ditemukan`}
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
              <button
                type="button"
                disabled={busy || !confirmed}
                onClick={() => void submit("commit")}
              >
                {busy ? "Mengimpor…" : "Setujui & Impor ke Database"}
              </button>
            </div>
          )}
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
    </div>
  );
}
