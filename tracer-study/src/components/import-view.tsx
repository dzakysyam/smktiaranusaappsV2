'use client';

import { useState } from 'react';

type PreviewRow = {
  alumniId: string;
  fullName: string;
  graduationYear: number;
  major: string;
};

type PreviewResult = {
  fileName: string;
  totalValid: number;
  totalErrors: number;
  preview: PreviewRow[];
  errors: Array<{ row: number; message: string }>;
};

export function ImportView() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<PreviewResult | null>(null);
  const [importText, setImportText] = useState(
    'ALU-2026-0001,Budi Santoso,2026,TJKT\nALU-2026-0002,Siti Rahmawati,2026,MPLB',
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'error'; message: string } | null>(null);

  async function handleFileAction(mode: 'preview' | 'commit') {
    if (!selectedFile) {
      setFeedback({ tone: 'error', message: 'Pilih file Excel (.xlsx) atau CSV terlebih dahulu.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('mode', mode);
      const res = await fetch('/api/v1/alumni/import', { method: 'POST', body: fd });
      const body = (await res.json().catch(() => null)) as {
        data?: PreviewResult & { created?: number; updated?: number };
        error?: { message?: string };
      } | null;

      if (!res.ok || !body?.data) {
        setFeedback({ tone: 'error', message: body?.error?.message ?? 'Gagal memproses file impor.' });
        return;
      }

      if (mode === 'preview') {
        setPreviewData(body.data);
        setFeedback({
          tone: body.data.totalErrors > 0 ? 'error' : 'ok',
          message: `Pratinjau selesai: ${body.data.totalValid} baris valid, ${body.data.totalErrors} baris bermasalah.`,
        });
      } else {
        setPreviewData(null);
        setSelectedFile(null);
        setFeedback({
          tone: 'ok',
          message: `Impor Excel/CSV berhasil: ${body.data.created ?? 0} lulusan baru dan ${body.data.updated ?? 0} diperbarui.`,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePasteImport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const graduates = importText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [alumniId = '', fullName = '', yearStr = '', major = ''] = line
            .split(/[;,]/)
            .map((p) => p.trim());
          return { alumniId, fullName, graduationYear: Number(yearStr), major };
        });

      const res = await fetch('/api/v1/alumni', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ graduates }),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { created: number; updated: number };
        error?: { message?: string };
      } | null;

      if (!res.ok || !body?.data) {
        setFeedback({ tone: 'error', message: body?.error?.message ?? 'Gagal mengimpor lulusan.' });
        return;
      }

      setFeedback({
        tone: 'ok',
        message: `Impor selesai: ${body.data.created} lulusan baru dan ${body.data.updated} diperbarui berdasarkan ID stabil.`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h1>Impor Lulusan Resmi</h1>
          <p className="muted">
            Tambahkan data siswa/lulusan sekaligus menggunakan file Excel (.xlsx) atau CSV agar
            cepat, akurat, dan tidak perlu input satu per satu.
          </p>
        </div>
        <div className="row">
          <a href="/api/v1/alumni/template?format=xlsx" className="btn btn-primary">
            Unduh Template Excel (.xlsx)
          </a>
          <a href="/api/v1/alumni/template?format=csv" className="btn btn-secondary">
            Unduh Template CSV
          </a>
        </div>
      </div>

      {feedback ? (
        <div role="status" className={feedback.tone === 'error' ? 'alert-error' : 'alert-ok'}>
          {feedback.message}
        </div>
      ) : null}

      <section
        className="card stack"
        style={{ border: '1.5px solid var(--navy)', borderRadius: '14px' }}
      >
        <div className="row-between">
          <div>
            <span className="badge badge-blue">Direkomendasikan</span>
            <h2 style={{ marginTop: '0.35rem' }}>Impor Massal dari File Excel (.xlsx) / CSV</h2>
            <p className="muted">
              Kolom wajib: <code>ID Alumni</code>, <code>Nama Lengkap</code>,{' '}
              <code>Tahun Lulus</code>, <code>Jurusan</code>. Mendukung hingga 2.000 baris sekaligus.
            </p>
          </div>
        </div>

        <div className="field">
          <label htmlFor="imp-file">Pilih File Excel (.xlsx) atau CSV</label>
          <input
            id="imp-file"
            type="file"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="input"
            onChange={(e) => {
              setSelectedFile(e.target.files?.[0] ?? null);
              setPreviewData(null);
            }}
          />
        </div>

        <div className="row">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy || !selectedFile}
            onClick={() => void handleFileAction('preview')}
          >
            {busy ? 'Memvalidasi...' : 'Pratinjau & Validasi'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !selectedFile || (previewData !== null && previewData.totalValid === 0)}
            onClick={() => void handleFileAction('commit')}
          >
            {busy ? 'Menyimpan...' : 'Simpan Impor Massal'}
          </button>
        </div>

        {previewData ? (
          <div className="stack" style={{ marginTop: '0.5rem' }}>
            <div className="row" style={{ gap: '0.5rem' }}>
              <span className="badge badge-green">Valid: {previewData.totalValid}</span>
              <span className="badge badge-yellow">Bermasalah: {previewData.totalErrors}</span>
            </div>

            {previewData.errors.length > 0 ? (
              <div className="alert-error">
                <strong>Catatan Validasi:</strong>
                <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                  {previewData.errors.slice(0, 10).map((err, idx) => (
                    <li key={idx}>
                      Baris {err.row}: {err.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {previewData.preview.length > 0 ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ID Alumni</th>
                      <th>Nama Lengkap</th>
                      <th>Tahun Lulus</th>
                      <th>Jurusan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewData.preview.map((row) => (
                      <tr key={row.alumniId}>
                        <td className="tabular">{row.alumniId}</td>
                        <td>{row.fullName}</td>
                        <td className="tabular">{row.graduationYear}</td>
                        <td>{row.major}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <details className="card">
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
          Alternatif: Tempel Teks CSV / Baris Cepat
        </summary>
        <form onSubmit={handlePasteImport} className="stack" style={{ marginTop: '0.85rem' }}>
          <div className="field">
            <label htmlFor="imp-csv">
              Daftar Lulusan (format: <code>alumniId,Nama Lengkap,TahunLulus,Jurusan</code>)
            </label>
            <textarea
              id="imp-csv"
              rows={5}
              className="textarea tabular"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
          </div>
          <div>
            <button type="submit" className="btn btn-secondary" disabled={busy}>
              {busy ? 'Mengimpor...' : 'Impor dari Teks'}
            </button>
          </div>
        </form>
      </details>
    </div>
  );
}
