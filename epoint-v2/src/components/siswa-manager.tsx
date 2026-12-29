"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { StudentComputedSummary } from "@/domain/points";
import type { SyncReport } from "@/lib/student-sync";

type ClassOption = {
  id: number;
  namaKelas: string;
  jurusan: "MPLB" | "TJKT";
};

type ImportPreviewRow = {
  rowNumber: number;
  rawNis: string;
  rawNama: string;
  rawKelas: string;
  rawJurusan: string;
  status: "valid" | "duplicate_file" | "duplicate_db" | "invalid";
  errors: string[];
};

type ImportPreviewState = {
  total: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  rows: ImportPreviewRow[];
};

type ImportCommitResult = {
  total: number;
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
  failedCount: number;
  sync: SyncReport;
  reportCsv: string;
};

type StudentFormState = {
  id?: number;
  nis: string;
  nisn: string;
  nama: string;
  namaKelas: string;
  jurusan: "MPLB" | "TJKT";
  jenisKelamin: "L" | "P";
  status: "AKTIF" | "NONAKTIF" | "LULUS" | "PINDAH" | "KELUAR";
  tahunLulus: string;
};

const EMPTY_FORM: StudentFormState = {
  nis: "",
  nisn: "",
  nama: "",
  namaKelas: "",
  jurusan: "MPLB",
  jenisKelamin: "L",
  status: "AKTIF",
  tahunLulus: "",
};

function formatSyncTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function SiswaManager({
  initialStudents,
  classes,
  filter,
  canManage,
  canImport,
  initialSync,
}: {
  initialStudents: readonly StudentComputedSummary[];
  classes: readonly ClassOption[];
  filter: { q: string; jurusan: string; kelasId: number; status: string };
  canManage: boolean;
  canImport: boolean;
  initialSync: SyncReport | null;
}) {
  const router = useRouter();
  const [syncInfo, setSyncInfo] = useState<SyncReport | null>(initialSync);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Modal Tambah/Ubah
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<StudentFormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [replaying, setReplaying] = useState(false);

  // Modal Konfirmasi Nonaktifkan / Aktifkan
  const [confirmTarget, setConfirmTarget] = useState<StudentComputedSummary | null>(null);
  const [confirmReason, setConfirmReason] = useState("");
  const [toggling, setToggling] = useState(false);

  // Modal Impor Massal
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [conflictPolicy, setConflictPolicy] = useState<"skip" | "update">("skip");
  const [preview, setPreview] = useState<ImportPreviewState | null>(null);
  const [commitResult, setCommitResult] = useState<ImportCommitResult | null>(null);
  const [importing, setImporting] = useState(false);

  function openCreate() {
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setBanner(null);
    setFormOpen(true);
  }

  function openEdit(s: StudentComputedSummary) {
    setForm({
      id: s.id,
      nis: s.nis,
      nisn: s.nisn ?? "",
      nama: s.nama,
      namaKelas: s.namaKelas,
      jurusan: s.jurusan,
      jenisKelamin: s.jenisKelamin ?? "L",
      status: s.status ?? "AKTIF",
      tahunLulus: s.tahunLulus ?? "",
    });
    setFieldErrors({});
    setBanner(null);
    setFormOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    setBanner(null);
    try {
      const isEdit = typeof form.id === "number";
      const res = await fetch(isEdit ? `/api/v1/students/${form.id}` : "/api/v1/students", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          nis: form.nis,
          nisn: form.nisn,
          nama: form.nama,
          namaKelas: form.namaKelas,
          jurusan: form.jurusan,
          jenisKelamin: form.jenisKelamin,
          status: form.status,
          tahunLulus: form.tahunLulus,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (json.fieldErrors) setFieldErrors(json.fieldErrors);
        setBanner({ kind: "err", text: json.error || "Gagal menyimpan data siswa." });
        return;
      }
      if (json.sync) setSyncInfo(json.sync);
      setFormOpen(false);
      setBanner({
        kind: "ok",
        text: isEdit
          ? `Data siswa ${form.nis} diperbarui dan disinkronkan ke portal terkait.`
          : `Siswa baru ${form.nis} ditambahkan dan disinkronkan ke portal terkait.`,
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmStatus() {
    if (!confirmTarget) return;
    setToggling(true);
    setBanner(null);
    const nextStatus = (confirmTarget.status ?? "AKTIF") === "AKTIF" ? "NONAKTIF" : "AKTIF";
    try {
      const res = await fetch(`/api/v1/students/${confirmTarget.id}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: nextStatus, reason: confirmReason }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Gagal mengubah status siswa." });
        return;
      }
      if (json.sync) setSyncInfo(json.sync);
      setConfirmTarget(null);
      setConfirmReason("");
      setBanner({
        kind: "ok",
        text:
          nextStatus === "AKTIF"
            ? `Siswa ${confirmTarget.nis} diaktifkan kembali.`
            : `Siswa ${confirmTarget.nis} dinonaktifkan (histori pelanggaran & prestasi tetap utuh).`,
      });
      router.refresh();
    } finally {
      setToggling(false);
    }
  }

  async function runImport(mode: "preview" | "commit") {
    if (!importFile) {
      setBanner({ kind: "err", text: "Pilih file CSV atau XLSX terlebih dahulu." });
      return;
    }
    setImporting(true);
    setBanner(null);
    try {
      const fd = new FormData();
      fd.set("file", importFile);
      fd.set("mode", mode);
      fd.set("conflictPolicy", conflictPolicy);
      const res = await fetch("/api/v1/students/import", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Proses impor gagal." });
        return;
      }
      if (mode === "preview") {
        setCommitResult(null);
        setPreview(json as ImportPreviewState);
      } else {
        setCommitResult(json as ImportCommitResult);
        if (json.sync) setSyncInfo(json.sync);
        router.refresh();
      }
    } finally {
      setImporting(false);
    }
  }

  async function handleReplaySync(fullSync = false) {
    setReplaying(true);
    setBanner(null);
    try {
      const res = await fetch("/api/v1/integrations/student-sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fullSync }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Gagal mengulangi sinkronisasi." });
        return;
      }
      if (json.sync) setSyncInfo(json.sync);
      const hasFail = Boolean(json.sync?.failedCount);
      setBanner({
        kind: hasFail ? "err" : "ok",
        text: hasFail
          ? "Sebagian portal masih gagal menerima sinkronisasi. Periksa detail status portal."
          : "Sinkronisasi ulang berhasil diselesaikan ke seluruh portal.",
      });
    } finally {
      setReplaying(false);
    }
  }

  function downloadImportReport() {
    if (!commitResult?.reportCsv) return;
    const blob = new Blob([commitResult.reportCsv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "hasil-impor-siswa-epoint.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      {banner ? (
        <div
          role="status"
          style={{
            padding: "12px 16px",
            borderRadius: 12,
            border: `1px solid ${banner.kind === "ok" ? "#86efac" : "#fca5a5"}`,
            background: banner.kind === "ok" ? "#f0fdf4" : "#fef2f2",
            color: banner.kind === "ok" ? "#166534" : "#991b1b",
            fontSize: 13.5,
            marginBottom: 14,
          }}
        >
          {banner.text}
        </div>
      ) : null}

      <section
        className="card"
        style={{ padding: "12px 16px", display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}
      >
        {syncInfo ? (
          <>
            <div style={{ fontSize: 13 }}>
              <strong>Sinkronisasi lintas portal terakhir:</strong> {formatSyncTime(syncInfo.syncedAt)} ({syncInfo.totalStudents} siswa)
              {typeof syncInfo.failedCount === "number" && syncInfo.failedCount > 0 ? (
                <span style={{ color: "#b91c1c", marginLeft: 8 }}>· {syncInfo.failedCount} antrean gagal</span>
              ) : null}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              {syncInfo.portals.map((p) => (
                <span
                  key={p.portal}
                  className={`badge ${p.status === "SYNCED" ? "badge-success" : p.status === "FAILED" ? "badge-danger" : "badge-neutral"}`}
                  title={p.error || `${p.count} baris`}
                >
                  {p.portal.toUpperCase()}: {p.status === "SYNCED" ? `Tersinkron (${p.count})` : p.status === "SKIPPED" ? "Dilewati" : `Gagal${p.error ? ` (${p.error})` : ""}`}
                </span>
              ))}
              {canManage && ((syncInfo.failedCount ?? 0) > 0 || (syncInfo.pendingCount ?? 0) > 0 || syncInfo.portals.some((p) => p.status === "FAILED")) ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 32, padding: "4px 10px", fontSize: 12 }}
                  disabled={replaying}
                  onClick={() => handleReplaySync(false)}
                >
                  {replaying ? "Menyinkronkan…" : "Ulangi Sinkronisasi"}
                </button>
              ) : canManage ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 32, padding: "4px 10px", fontSize: 12 }}
                  disabled={replaying}
                  onClick={() => handleReplaySync(true)}
                >
                  {replaying ? "Menyinkronkan…" : "Sinkronkan Semua"}
                </button>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 13 }}>
              <strong>Sinkronisasi lintas portal terakhir:</strong> Belum ada mutasi outbox tercatat
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              {(["PRESTA", "RIASEC", "SENTRA", "ERAPORT"] as const).map((portal) => (
                <span key={portal} className="badge badge-neutral">
                  {portal}: Siap
                </span>
              ))}
              {canManage ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 32, padding: "4px 10px", fontSize: 12 }}
                  disabled={replaying}
                  onClick={() => handleReplaySync(true)}
                >
                  {replaying ? "Menyinkronkan…" : "Sinkronkan Semua"}
                </button>
              ) : null}
            </div>
          </>
        )}
      </section>

      <section className="card">
        <form className="filter-bar" method="get" action="/siswa">
          <div className="field" style={{ flex: "1 1 200px" }}>
            <label htmlFor="q">Cari Nama / NIS / NISN</label>
            <input
              id="q"
              name="q"
              type="search"
              className="input"
              defaultValue={filter.q}
              placeholder="Contoh: NIS atau Nama Siswa"
            />
          </div>

          <div className="field" style={{ width: 150 }}>
            <label htmlFor="jurusan">Jurusan</label>
            <select id="jurusan" name="jurusan" className="select" defaultValue={filter.jurusan}>
              <option value="">Semua Jurusan</option>
              <option value="MPLB">MPLB</option>
              <option value="TJKT">TJKT</option>
            </select>
          </div>

          <div className="field" style={{ width: 185 }}>
            <label htmlFor="kelasId">Kelas</label>
            <select id="kelasId" name="kelasId" className="select" defaultValue={String(filter.kelasId)}>
              <option value="0">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.namaKelas} ({c.jurusan})
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ width: 150 }}>
            <label htmlFor="status">Status</label>
            <select id="status" name="status" className="select" defaultValue={filter.status}>
              <option value="AKTIF">Aktif</option>
              <option value="NONAKTIF">Nonaktif</option>
              <option value="LULUS">Lulus</option>
              <option value="PINDAH">Pindah</option>
              <option value="KELUAR">Keluar</option>
              <option value="ALL">Semua Status</option>
            </select>
          </div>

          <button type="submit" className="btn-primary">
            Terapkan Filter
          </button>
          <Link href="/siswa" className="btn-secondary">
            Atur Ulang
          </Link>
        </form>
      </section>

      <section className="card">
        <div className="card-head" style={{ flexWrap: "wrap", gap: 10 }}>
          <div>
            <h2 className="card-title">Daftar Siswa ({initialStudents.length})</h2>
            <p className="card-sub">
              Sumber master terintegrasi lintas E-Point, eRapor, PRESTA, RIASEC, dan SENTRA
            </p>
          </div>
          {canManage || canImport ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {canImport ? (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setPreview(null);
                    setCommitResult(null);
                    setImportFile(null);
                    setImportOpen(true);
                  }}
                >
                  Impor Excel (.xlsx) / CSV (Direkomendasikan)
                </button>
              ) : null}
              {canManage ? (
                <button type="button" className="btn-secondary" onClick={openCreate}>
                  + Tambah Siswa Satuan
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {initialStudents.length === 0 ? (
          <div className="empty-state">Tidak ada siswa yang sesuai dengan filter pencarian.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>NIS / NISN</th>
                  <th>Nama Lengkap</th>
                  <th>Kelas</th>
                  <th>Jurusan</th>
                  <th>Status</th>
                  <th className="num">Pelanggaran</th>
                  <th className="num">Prestasi</th>
                  <th className="num">Skor Akhir</th>
                  <th>Predikat</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {initialStudents.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.nis}</strong>
                      <div className="card-sub">{s.nisn || "-"}</div>
                    </td>
                    <td>{s.nama}</td>
                    <td>{s.namaKelas}</td>
                    <td>
                      <span className="badge badge-neutral">{s.jurusan}</span>
                    </td>
                    <td>
                      <span className={`badge ${(s.status ?? "AKTIF") === "AKTIF" ? "badge-success" : "badge-warning"}`}>
                        {s.status ?? "AKTIF"}
                      </span>
                    </td>
                    <td className="num">-{s.totalPelanggaran}</td>
                    <td className="num">+{s.totalPrestasi}</td>
                    <td className="num">
                      <strong>{s.skor}</strong>
                    </td>
                    <td>
                      <span className={`badge badge-${s.predikat.tone}`}>{s.predikat.label}</span>
                    </td>
                    <td>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        <Link href={`/siswa/${s.id}`} className="btn-secondary">
                          Detail
                        </Link>
                        {canManage ? (
                          <>
                            <button type="button" className="btn-secondary" onClick={() => openEdit(s)}>
                              Ubah
                            </button>
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => {
                                setConfirmTarget(s);
                                setConfirmReason("");
                              }}
                            >
                              {(s.status ?? "AKTIF") === "AKTIF" ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={form.id ? "Ubah Data Siswa" : "Tambah Siswa Baru"}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15,23,42,.55)",
            display: "grid",
            placeItems: "center",
            padding: 16,
            zIndex: 80,
          }}
        >
          <form onSubmit={handleSave} className="card" style={{ width: "min(560px, 100%)", maxHeight: "90vh", overflowY: "auto", margin: 0 }}>
            <h3 className="card-title">{form.id ? "Ubah Data Siswa" : "Tambah Siswa Baru"}</h3>
            <p className="card-sub" style={{ marginBottom: 14 }}>
              Perubahan disimpan ke E-Point dan disinkronkan otomatis ke PRESTA, RIASEC, dan SENTRA.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
              <div className="field">
                <label htmlFor="f-nis">NIS *</label>
                <input
                  id="f-nis"
                  className="input"
                  value={form.nis}
                  onChange={(e) => setForm({ ...form, nis: e.target.value })}
                  required
                />
                {fieldErrors.nis ? <small style={{ color: "#b91c1c" }}>{fieldErrors.nis}</small> : null}
              </div>
              <div className="field">
                <label htmlFor="f-nisn">NISN (opsional)</label>
                <input
                  id="f-nisn"
                  className="input"
                  value={form.nisn}
                  onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                />
                {fieldErrors.nisn ? <small style={{ color: "#b91c1c" }}>{fieldErrors.nisn}</small> : null}
              </div>
              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <label htmlFor="f-nama">Nama Lengkap *</label>
                <input
                  id="f-nama"
                  className="input"
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  required
                />
                {fieldErrors.nama ? <small style={{ color: "#b91c1c" }}>{fieldErrors.nama}</small> : null}
              </div>
              <div className="field">
                <label htmlFor="f-kelas">Kelas *</label>
                <input
                  id="f-kelas"
                  className="input"
                  list="kelas-options"
                  placeholder="Contoh: X MPLB 1"
                  value={form.namaKelas}
                  onChange={(e) => setForm({ ...form, namaKelas: e.target.value })}
                  required
                />
                <datalist id="kelas-options">
                  {classes.map((c) => (
                    <option key={c.id} value={c.namaKelas} />
                  ))}
                </datalist>
                {fieldErrors.namaKelas ? <small style={{ color: "#b91c1c" }}>{fieldErrors.namaKelas}</small> : null}
              </div>
              <div className="field">
                <label htmlFor="f-jurusan">Jurusan *</label>
                <select
                  id="f-jurusan"
                  className="select"
                  value={form.jurusan}
                  onChange={(e) => setForm({ ...form, jurusan: e.target.value as "MPLB" | "TJKT" })}
                >
                  <option value="MPLB">MPLB</option>
                  <option value="TJKT">TJKT</option>
                </select>
                {fieldErrors.jurusan ? <small style={{ color: "#b91c1c" }}>{fieldErrors.jurusan}</small> : null}
              </div>
              <div className="field">
                <label htmlFor="f-jk">Jenis Kelamin</label>
                <select
                  id="f-jk"
                  className="select"
                  value={form.jenisKelamin}
                  onChange={(e) => setForm({ ...form, jenisKelamin: e.target.value as "L" | "P" })}
                >
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="f-status">Status</label>
                <select
                  id="f-status"
                  className="select"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as StudentFormState["status"] })}
                >
                  <option value="AKTIF">AKTIF</option>
                  <option value="NONAKTIF">NONAKTIF</option>
                  <option value="LULUS">LULUS</option>
                  <option value="PINDAH">PINDAH</option>
                  <option value="KELUAR">KELUAR</option>
                </select>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
              <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)}>
                Batal
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan & Sinkronkan"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {confirmTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Perubahan Status Siswa"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15,23,42,.55)",
            display: "grid",
            placeItems: "center",
            padding: 16,
            zIndex: 80,
          }}
        >
          <div className="card" style={{ width: "min(440px, 100%)", margin: 0 }}>
            <h3 className="card-title">
              {(confirmTarget.status ?? "AKTIF") === "AKTIF" ? "Nonaktifkan Siswa?" : "Aktifkan Kembali Siswa?"}
            </h3>
            <p className="card-sub" style={{ marginTop: 6 }}>
              <strong>{confirmTarget.nama}</strong> (NIS {confirmTarget.nis}). Histori nilai, rapor, presensi, pelanggaran, dan prestasi <strong>tidak dihapus</strong>.
            </p>
            <div className="field" style={{ marginTop: 12 }}>
              <label htmlFor="f-reason">Catatan alasan (opsional)</label>
              <input
                id="f-reason"
                className="input"
                value={confirmReason}
                onChange={(e) => setConfirmReason(e.target.value)}
                placeholder="Contoh: Mutasi atau koreksi status"
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
              <button type="button" className="btn-secondary" onClick={() => setConfirmTarget(null)}>
                Batal
              </button>
              <button type="button" className="btn-primary" disabled={toggling} onClick={handleConfirmStatus}>
                {toggling ? "Memproses..." : "Konfirmasi"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {importOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Impor Siswa Massal"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15,23,42,.55)",
            display: "grid",
            placeItems: "center",
            padding: 16,
            zIndex: 80,
          }}
        >
          <div className="card" style={{ width: "min(760px, 100%)", maxHeight: "90vh", overflowY: "auto", margin: 0 }}>
            <div className="card-head">
              <div>
                <h3 className="card-title">Impor Siswa Massal (CSV / XLSX)</h3>
                <p className="card-sub">Pratinjau & validasi otomatis sebelum menyimpan ke database</p>
              </div>
              <button type="button" className="btn-secondary" onClick={() => setImportOpen(false)}>
                Tutup
              </button>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
              <a href="/api/v1/students/import/template?format=xlsx" className="btn-primary">
                Unduh Template Excel (.xlsx) — Direkomendasikan
              </a>
              <a href="/api/v1/students/import/template?format=csv" className="btn-secondary">
                Unduh Template CSV
              </a>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginBottom: 12 }}>
              <div className="field">
                <label htmlFor="imp-file">Pilih File (.csv / .xlsx, maks 5 MB)</label>
                <input
                  id="imp-file"
                  type="file"
                  accept=".csv,.xlsx"
                  className="input"
                  onChange={(e) => {
                    setImportFile(e.target.files?.[0] ?? null);
                    setPreview(null);
                    setCommitResult(null);
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="imp-policy">Jika NIS Sudah Ada</label>
                <select
                  id="imp-policy"
                  className="select"
                  value={conflictPolicy}
                  onChange={(e) => setConflictPolicy(e.target.value as "skip" | "update")}
                >
                  <option value="skip">Lewati duplikat (aman, bawaan)</option>
                  <option value="update">Perbarui data yang sudah ada</option>
                </select>
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
              <button type="button" className="btn-secondary" disabled={!importFile || importing} onClick={() => runImport("preview")}>
                {importing ? "Memvalidasi..." : "1. Validasi & Pratinjau"}
              </button>
              {preview && preview.rows.length > 0 ? (
                <button type="button" className="btn-primary" disabled={importing} onClick={() => runImport("commit")}>
                  {importing ? "Menyimpan..." : "2. Konfirmasi & Simpan Impor"}
                </button>
              ) : null}
            </div>

            {preview ? (
              <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: 12 }}>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10, fontSize: 13 }}>
                  <span className="badge badge-neutral">Total: {preview.total}</span>
                  <span className="badge badge-success">Valid: {preview.validCount}</span>
                  <span className="badge badge-warning">Duplikat: {preview.duplicateCount}</span>
                  <span className="badge badge-danger">Ditolak: {preview.invalidCount}</span>
                </div>
                <div className="table-wrap" style={{ maxHeight: 240, overflowY: "auto" }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Baris</th>
                        <th>NIS</th>
                        <th>Nama</th>
                        <th>Kelas</th>
                        <th>Status</th>
                        <th>Keterangan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.rows.slice(0, 100).map((r) => (
                        <tr key={`${r.rowNumber}-${r.rawNis}`}>
                          <td>{r.rowNumber}</td>
                          <td>{r.rawNis || "-"}</td>
                          <td>{r.rawNama || "-"}</td>
                          <td>{r.rawKelas || "-"}</td>
                          <td>
                            <span
                              className={`badge ${
                                r.status === "valid"
                                  ? "badge-success"
                                  : r.status === "invalid"
                                    ? "badge-danger"
                                    : "badge-warning"
                              }`}
                            >
                              {r.status === "valid"
                                ? "Valid"
                                : r.status === "invalid"
                                  ? "Ditolak"
                                  : r.status === "duplicate_file"
                                    ? "Duplikat File"
                                    : "Sudah Ada"}
                            </span>
                          </td>
                          <td>{r.errors.join("; ") || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            {commitResult ? (
              <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: "#f0fdf4", border: "1px solid #86efac", color: "#166534", fontSize: 13 }}>
                <strong>Impor selesai:</strong> {commitResult.importedCount} ditambahkan, {commitResult.updatedCount} diperbarui, {commitResult.skippedCount} dilewati, {commitResult.failedCount} ditolak.
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="btn-secondary" onClick={downloadImportReport}>
                    Unduh Laporan Hasil Impor (CSV)
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
