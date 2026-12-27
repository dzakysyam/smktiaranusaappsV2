"use client";

import { useState } from "react";
import Link from "next/link";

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

export function FinanceImportClient() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [committed, setCommitted] = useState<CommitResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function submit(mode: "preview" | "commit") {
    if (!file) {
      setErrorMsg("Pilih file Excel (.xlsx) terlebih dahulu.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    if (mode === "preview") setCommitted(null);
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
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: "1rem", maxWidth: "1040px" }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
        <div>
          <p className="muted" style={{ margin: 0 }}>
            Workflow resmi: Unduh Template → Unggah → Validasi &amp; Preview → Persetujuan → Import Atomik.
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <Link href="/keuangan" className="btn btn-secondary">
            Kembali ke Loket
          </Link>
          <a href="/api/finance/import/template" className="btn btn-primary">
            Unduh Template XLSX
          </a>
        </div>
      </div>

      <section className="card" style={{ padding: "1.25rem", display: "grid", gap: "0.85rem" }}>
        <h2 style={{ margin: 0, fontSize: "1.05rem" }}>1. Pilih File Excel Keuangan (.xlsx)</h2>
        <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>
          Format wajib menggunakan 6 sheet resmi (<strong>Tarif</strong>, <strong>Tagihan</strong>,{" "}
          <strong>Pembayaran</strong>, <strong>Alokasi</strong>, <strong>Saldo_Awal</strong>,{" "}
          <strong>Panduan</strong>). Impor keuangan tidak membuat siswa baru dan tidak mengubah transaksi terverifikasi.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
          <input
            type="file"
            accept=".xlsx"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setPreview(null);
              setCommitted(null);
              setErrorMsg(null);
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={!file || busy}
            onClick={() => void submit("preview")}
          >
            {busy ? "Memvalidasi…" : "Validasi & Preview"}
          </button>
        </div>
        {errorMsg ? (
          <div role="alert" className="alert alert-error">
            {errorMsg}
          </div>
        ) : null}
      </section>

      {preview ? (
        <section className="card" style={{ padding: "1.25rem", display: "grid", gap: "1rem" }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
            <h2 style={{ margin: 0, fontSize: "1.05rem" }}>2. Hasil Validasi &amp; Preview</h2>
            <span className={`badge ${preview.canCommit ? "badge-success" : "badge-danger"}`}>
              {preview.canCommit ? "Siap Diimpor" : `${preview.summary.errorCount} Error Ditemukan`}
            </span>
          </div>

          <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
            <div className="kpi-box"><span>Tarif</span><strong>{preview.summary.tarifCount}</strong></div>
            <div className="kpi-box"><span>Tagihan</span><strong>{preview.summary.tagihanCount}</strong></div>
            <div className="kpi-box"><span>Pembayaran</span><strong>{preview.summary.pembayaranCount}</strong></div>
            <div className="kpi-box"><span>Alokasi</span><strong>{preview.summary.alokasiCount}</strong></div>
            <div className="kpi-box"><span>Saldo Awal</span><strong>{preview.summary.saldoAwalCount}</strong></div>
            <div className="kpi-box"><span>NIS Cocok</span><strong>{preview.summary.matchedStudents} / {preview.summary.totalReferencedNis}</strong></div>
          </div>

          {preview.summary.pembayaranSkippedExisting > 0 ? (
            <p className="muted" style={{ margin: 0, fontSize: "0.86rem" }}>
              {preview.summary.pembayaranSkippedExisting} baris pembayaran dengan referensi yang sudah ada akan dilewati otomatis (idempoten).
            </p>
          ) : null}

          {preview.errors.length > 0 ? (
            <div style={{ overflowX: "auto" }}>
              <table className="data-table">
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
                      <td>{err.sheet}</td>
                      <td>{err.row}</td>
                      <td><code>{err.column}</code></td>
                      <td>{err.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void submit("commit")}
              >
                {busy ? "Mengimpor…" : "Setujui & Impor ke Database"}
              </button>
            </div>
          )}
        </section>
      ) : null}

      {committed ? (
        <section className="card" style={{ padding: "1.25rem", display: "grid", gap: "0.75rem" }}>
          <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Impor Berhasil ({committed.batchId})</h2>
          <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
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
