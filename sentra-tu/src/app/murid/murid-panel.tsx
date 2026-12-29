"use client";

import { useCallback, useMemo, useState } from "react";
import type { Actor } from "@/lib/workflow";
import type { ClientActor } from "@/lib/public-dto";
import { isTuHead } from "@/lib/roles";
import type { StudentRecord } from "@/lib/students";
import { DataTable, MobileActionBar, type DataTableColumn, type DataTableFilter } from "@/app/data-table";
import { DownloadSimple } from "@/app/icons";

export type SerializedStudent = Omit<
  StudentRecord,
  "statusDate" | "deletedAt" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy"
> & {
  statusDate: string | null;
  createdAt: string;
  updatedAt: string;
};

const statusBadge: Record<string, { label: string; cls: string }> = {
  AKTIF: { label: "Aktif", cls: "badge-success" },
  LULUS: { label: "Lulus", cls: "badge-info" },
  KELUAR: { label: "Keluar", cls: "badge-danger" },
  PINDAH: { label: "Pindah", cls: "badge-warning" },
};

export function MuridPanel({
  actor,
  initialStudents,
}: {
  actor: Actor | ClientActor;
  initialStudents: SerializedStudent[];
}) {
  const canEdit = actor.role === "tu_staff" || isTuHead(actor.role);
  const canManageStatus = canEdit || actor.role === "principal";
  const isHead = isTuHead(actor.role);
  const [students, setStudents] = useState<SerializedStudent[]>(initialStudents);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  // Form tambah / ubah
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nis, setNis] = useState("");
  const [nisn, setNisn] = useState("");
  const [nama, setNama] = useState("");
  const [jenisKelamin, setJenisKelamin] = useState<"L" | "P">("L");
  const [angkatan, setAngkatan] = useState("2026");
  const [jurusan, setJurusan] = useState<"TJKT" | "MPLB">("TJKT");
  const [tingkat, setTingkat] = useState("10");
  const [rombel, setRombel] = useState("X TJKT 1");
  const [kontakWali, setKontakWali] = useState("");

  // Ubah status KELUAR / PINDAH & konfirmasi hapus
  const [statusTarget, setStatusTarget] = useState<SerializedStudent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SerializedStudent | null>(null);
  const [nextStatus, setNextStatus] = useState<"KELUAR" | "PINDAH">("PINDAH");
  const [statusReason, setStatusReason] = useState("");

  // Impor CSV / Excel
  const [importFile, setImportFile] = useState<File | null>(null);
  const [csvText, setCsvText] = useState("");
  const [importPreview, setImportPreview] = useState<{
    validRows: { nis: string; nama: string; jurusan: string; tingkat: number; rombel: string }[];
    errors: { rowNumber: number; nis: string; reason: string }[];
  } | null>(null);

  // Kenaikan kelas (Kepala TU)
  const [promoteAngkatan, setPromoteAngkatan] = useState("2026");
  const [promotePreview, setPromotePreview] = useState<{
    angkatan: number;
    affectedCount: number;
    summary: { toTingkat11: number; toTingkat12: number; toLulus: number };
  } | null>(null);

  async function refresh() {
    const res = await fetch("/api/students");
    if (res.ok) setStudents(await res.json());
  }

  function resetForm() {
    setEditingId(null);
    setNis("");
    setNisn("");
    setNama("");
    setJenisKelamin("L");
    setAngkatan("2026");
    setJurusan("TJKT");
    setTingkat("10");
    setRombel("X TJKT 1");
    setKontakWali("");
  }

  async function saveStudent(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const payload = {
        ...(editingId ? {} : { nis: nis.trim() }),
        nisn: nisn.trim() || null,
        nama: nama.trim(),
        jenisKelamin,
        angkatan: Number(angkatan),
        jurusan,
        tingkat: Number(tingkat) as 10 | 11 | 12,
        rombel: rombel.trim(),
        kontakWali: kontakWali.trim() || null,
      };
      const res = await fetch(editingId ? `/api/students/${editingId}` : "/api/students", {
        method: editingId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Data murid belum tersimpan");
        return;
      }
      setNotice(editingId ? "Perubahan data murid tersimpan" : "Murid baru berhasil ditambahkan");
      resetForm();
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function applyStatusChange(e: React.FormEvent) {
    e.preventDefault();
    if (!statusTarget) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch(`/api/students/${statusTarget.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: nextStatus, statusReason: statusReason.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Status murid gagal diperbarui");
        return;
      }
      setNotice(`Status ${statusTarget.nama} diubah menjadi ${nextStatus}`);
      setStatusTarget(null);
      setStatusReason("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const handleReactivate = useCallback(async (s: SerializedStudent) => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch(`/api/students/${s.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "AKTIF", statusReason: null }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Status murid gagal diaktifkan kembali");
        return;
      }
      setNotice(`Status ${s.nama} diaktifkan kembali`);
      await refresh();
    } finally {
      setBusy(false);
    }
  }, []);

  const handleDelete = useCallback(async (s: SerializedStudent) => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch(`/api/students/${s.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Murid tidak dapat dihapus");
        return;
      }
      setNotice(`Data ${s.nama} dihapus dari daftar aktif`);
      setDeleteTarget(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }, []);

  async function runImport(mode: "preview" | "commit") {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      let res: Response;
      if (importFile) {
        const fd = new FormData();
        fd.append("file", importFile);
        res = await fetch(`/api/students/import?mode=${mode}`, { method: "POST", body: fd });
      } else {
        res = await fetch(`/api/students/import?mode=${mode}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ csvText, mode }),
        });
      }
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Impor murid gagal diproses");
        return;
      }
      if (mode === "preview") {
        setImportPreview({ validRows: json.validRows, errors: json.errors });
        setNotice(`Pratinjau impor: ${json.validRows.length} baris siap, ${json.errors.length} baris gagal`);
      } else {
        setImportPreview(null);
        setImportFile(null);
        setCsvText("");
        setNotice(`${json.insertedCount} murid berhasil diimpor`);
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function runPromote(mode: "preview" | "commit") {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch("/api/students/promote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ angkatan: Number(promoteAngkatan), mode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Kenaikan kelas gagal diproses");
        return;
      }
      if (mode === "preview") {
        setPromotePreview(json);
      } else {
        setPromotePreview(null);
        setNotice(`Kenaikan kelas angkatan ${json.angkatan} selesai untuk ${json.affectedCount} murid`);
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  const columns: DataTableColumn<SerializedStudent>[] = useMemo(
    () => [
      {
        key: "nis",
        label: "NIS",
        priority: 1,
        sticky: "left",
        sortValue: s => s.nis,
        render: s => <strong className="num-col">{s.nis}</strong>,
      },
      {
        key: "nama",
        label: "Nama murid",
        priority: 1,
        sortValue: s => s.nama,
        render: s => s.nama,
      },
      {
        key: "rombel",
        label: "Rombel",
        priority: 2,
        sortValue: s => s.rombel,
        render: s => `${s.rombel} (${s.jurusan})`,
      },
      {
        key: "angkatan",
        label: "Angkatan",
        priority: 3,
        align: "right",
        sortValue: s => s.angkatan,
        render: s => s.angkatan,
      },
      {
        key: "status",
        label: "Status",
        priority: 1,
        sortValue: s => s.status,
        render: s => {
          const meta = statusBadge[s.status] ?? { label: s.status, cls: "badge-neutral" };
          return <span className={`badge ${meta.cls}`}>{meta.label}</span>;
        },
      },
      ...(canManageStatus
        ? [
            {
              key: "actions",
              label: "Aksi",
              priority: 1 as const,
              sticky: "right" as const,
              render: (s: SerializedStudent) => (
                <div className="action-group">
                  {canEdit ? (
                    <button
                      type="button"
                      className="button-secondary dt-touch-btn"
                      onClick={() => {
                        setEditingId(s.id);
                        setNis(s.nis);
                        setNisn(s.nisn ?? "");
                        setNama(s.nama);
                        setJenisKelamin(s.jenisKelamin);
                        setAngkatan(String(s.angkatan));
                        setJurusan(s.jurusan);
                        setTingkat(String(s.tingkat));
                        setRombel(s.rombel);
                        setKontakWali(s.kontakWali ?? "");
                      }}
                    >
                      Ubah
                    </button>
                  ) : null}
                  {s.status === "AKTIF" ? (
                    <button
                      type="button"
                      className="button-secondary dt-touch-btn"
                      disabled={busy}
                      onClick={() => setStatusTarget(s)}
                    >
                      Keluar/Pindah
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="button button-sm dt-touch-btn"
                      disabled={busy}
                      onClick={() => void handleReactivate(s)}
                    >
                      Aktifkan Kembali
                    </button>
                  )}
                  <button
                    type="button"
                    className="button-danger dt-touch-btn"
                    disabled={busy}
                    onClick={() => setDeleteTarget(s)}
                  >
                    Hapus
                  </button>
                </div>
              ),
            },
          ]
        : []),
    ],
    [canEdit, canManageStatus, busy, handleReactivate],
  );

  const filters: DataTableFilter<SerializedStudent>[] = useMemo(
    () => [
      {
        key: "tingkat",
        label: "Tingkat",
        options: [
          { value: "10", label: "Kelas 10" },
          { value: "11", label: "Kelas 11" },
          { value: "12", label: "Kelas 12" },
        ],
        match: (s, v) => String(s.tingkat) === v,
      },
      {
        key: "jurusan",
        label: "Jurusan",
        options: [
          { value: "TJKT", label: "TJKT" },
          { value: "MPLB", label: "MPLB" },
        ],
        match: (s, v) => s.jurusan === v,
      },
      {
        key: "status",
        label: "Status",
        options: [
          { value: "AKTIF", label: "Aktif" },
          { value: "LULUS", label: "Lulus" },
          { value: "KELUAR", label: "Keluar" },
          { value: "PINDAH", label: "Pindah" },
        ],
        match: (s, v) => s.status === v,
      },
    ],
    [],
  );

  return (
    <div className="module-stack">
      <div className="page-head">
        <div>
          <h1>Data murid</h1>
          <p className="sub-meta-line">
            {students.length} murid tercatat di semua tingkat dan jurusan
          </p>
        </div>
      </div>

      {deleteTarget ? (
        <section className="card confirm-box" role="region" aria-label="Konfirmasi hapus murid">
          <div className="card-head">
            <h2>Hapus data {deleteTarget.nama} ({deleteTarget.nis})?</h2>
          </div>
          <p className="sub-meta-line" style={{ marginBottom: "0.9rem" }}>
            Data murid akan diarsipkan dari daftar aktif. Bila murid sudah memiliki tagihan atau pembayaran, sistem akan menolak penghapusan dan menyarankan ubah status ke Keluar atau Pindah
          </p>
          <div className="action-group">
            <button
              type="button"
              className="button-danger dt-touch-btn"
              disabled={busy}
              onClick={() => void handleDelete(deleteTarget)}
            >
              {busy ? "Menghapus" : "Hapus murid"}
            </button>
            <button
              type="button"
              className="button-secondary dt-touch-btn"
              onClick={() => setDeleteTarget(null)}
            >
              Batal
            </button>
          </div>
        </section>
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

      <section className="card">
        <div className="card-head">
          <h2>Daftar murid terdaftar</h2>
          <span className="badge badge-neutral">{students.length} murid</span>
        </div>
        <DataTable
          rows={students}
          rowKey={s => s.id}
          columns={columns}
          filters={filters}
          searchPlaceholder="Cari NIS atau nama murid"
          searchMatch={(s, q) =>
            s.nis.toLowerCase().includes(q) ||
            s.nama.toLowerCase().includes(q) ||
            s.rombel.toLowerCase().includes(q)
          }
          urlPrefix="murid"
          emptyMessage="Belum ada data murid"
          emptyHint="Tambahkan murid baru atau impor lewat contoh berkas Excel di bawah"
          caption="Daftar murid SMK Tiara Nusa"
        />
      </section>

      {statusTarget ? (
        <section className="card">
          <div className="card-head">
            <h2>Nonaktifkan murid: {statusTarget.nama}</h2>
            <button type="button" className="button-secondary button-sm" onClick={() => setStatusTarget(null)}>
              Batal
            </button>
          </div>
          <form className="form-grid" onSubmit={applyStatusChange}>
            <label>
              Status baru
              <select
                value={nextStatus}
                onChange={e => setNextStatus(e.target.value as "KELUAR" | "PINDAH")}
              >
                <option value="PINDAH">Pindah sekolah</option>
                <option value="KELUAR">Keluar</option>
              </select>
            </label>
            <label>
              Alasan wajib
              <input
                required
                maxLength={200}
                value={statusReason}
                onChange={e => setStatusReason(e.target.value)}
                placeholder="Tuliskan alasan perubahan status"
              />
            </label>
            <div className="form-actions">
              <button type="submit" className="button-danger" disabled={busy}>
                Simpan status nonaktif
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {canEdit ? (
        <>
          <section id="impor-murid" className="card">
            <div className="card-head">
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                  <h2>Impor Massal Excel (.xlsx) / CSV</h2>
                  <span className="badge badge-info">Direkomendasikan</span>
                </div>
                <p className="sub-meta-line">
                  Cara tercepat memasukkan banyak murid sekaligus dengan pratinjau validasi otomatis sebelum disimpan
                </p>
              </div>
              <div className="action-group">
                <a
                  href="/api/students/template"
                  download="Template-Impor-Murid-SENTRA.xlsx"
                  className="button dt-touch-btn"
                >
                  <DownloadSimple size={15} weight="regular" aria-hidden="true" />
                  <span>Unduh Template Excel (.xlsx)</span>
                </a>
                <a
                  href="/api/students/template?format=csv"
                  download="Template-Impor-Murid-SENTRA.csv"
                  className="button-secondary dt-touch-btn"
                >
                  <DownloadSimple size={15} weight="regular" aria-hidden="true" />
                  <span>Unduh Template CSV</span>
                </a>
              </div>
            </div>
            <div className="form-grid">
              <label>
                Pilih berkas Excel (.xlsx) atau CSV
                <input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={e => setImportFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <label style={{ gridColumn: "1 / -1" }}>
                Atau tempel isi CSV (header: nis,nama,jenisKelamin,angkatan,jurusan,tingkat,rombel)
                <textarea
                  rows={3}
                  value={csvText}
                  onChange={e => setCsvText(e.target.value)}
                  placeholder="nis,nama,jenisKelamin,angkatan,jurusan,tingkat,rombel"
                />
              </label>
              <div className="form-actions">
                <button type="button" className="button-secondary" disabled={busy} onClick={() => void runImport("preview")}>
                  Pratinjau impor
                </button>
                {importPreview && importPreview.validRows.length > 0 ? (
                  <button type="button" disabled={busy} onClick={() => void runImport("commit")}>
                    Simpan {importPreview.validRows.length} baris valid
                  </button>
                ) : null}
              </div>
            </div>

            {importPreview ? (
              <div style={{ marginTop: "1rem" }}>
                <p className="muted">
                  Baris valid: {importPreview.validRows.length} · Baris gagal: {importPreview.errors.length}
                </p>
                {importPreview.errors.length > 0 ? (
                  <ul className="audit-list">
                    {importPreview.errors.map((err, i) => (
                      <li key={`${err.rowNumber}-${i}`}>
                        Baris {err.rowNumber} ({err.nis}): {err.reason}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </section>

          <section id="form-murid" className="card">
            <div className="card-head">
              <h2>{editingId ? "Ubah data murid" : "Tambah murid satuan"}</h2>
              {editingId ? (
                <button type="button" className="button-secondary button-sm" onClick={resetForm}>
                  Batal ubah
                </button>
              ) : null}
            </div>
            <form className="form-grid" onSubmit={saveStudent}>
              <label>
                NIS
                <input
                  required
                  disabled={Boolean(editingId)}
                  value={nis}
                  onChange={e => setNis(e.target.value)}
                  placeholder="Contoh: 20261001"
                />
              </label>
              <label>
                Nama lengkap
                <input
                  required
                  maxLength={120}
                  value={nama}
                  onChange={e => setNama(e.target.value)}
                  placeholder="Nama sesuai dapodik"
                />
              </label>
              <label>
                Jenis kelamin
                <select value={jenisKelamin} onChange={e => setJenisKelamin(e.target.value as "L" | "P")}>
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
                </select>
              </label>
              <label>
                Angkatan masuk
                <input
                  required
                  type="number"
                  min="2015"
                  max="2040"
                  value={angkatan}
                  onChange={e => setAngkatan(e.target.value)}
                />
              </label>
              <label>
                Jurusan
                <select value={jurusan} onChange={e => setJurusan(e.target.value as "TJKT" | "MPLB")}>
                  <option value="TJKT">TJKT</option>
                  <option value="MPLB">MPLB</option>
                </select>
              </label>
              <label>
                Tingkat kelas
                <select value={tingkat} onChange={e => setTingkat(e.target.value)}>
                  <option value="10">Kelas 10</option>
                  <option value="11">Kelas 11</option>
                  <option value="12">Kelas 12</option>
                </select>
              </label>
              <label>
                Rombel
                <input
                  required
                  maxLength={40}
                  value={rombel}
                  onChange={e => setRombel(e.target.value)}
                  placeholder="Contoh: X TJKT 1"
                />
              </label>
              <label>
                NISN (opsional)
                <input
                  maxLength={20}
                  value={nisn}
                  onChange={e => setNisn(e.target.value)}
                  placeholder="Nomor NISN"
                />
              </label>
              <label>
                Kontak wali (opsional)
                <input
                  maxLength={40}
                  value={kontakWali}
                  onChange={e => setKontakWali(e.target.value)}
                  placeholder="Nomor WhatsApp atau telepon wali"
                />
              </label>
              <div className="form-actions">
                <button type="submit" disabled={busy}>
                  {editingId ? "Simpan perubahan" : "Tambah murid"}
                </button>
              </div>
            </form>
          </section>
        </>
      ) : null}

      {isHead ? (
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Kenaikan kelas per angkatan</h2>
              <p className="sub-meta-line">Tagihan dan tunggakan kelas sebelumnya tetap melekat pada murid</p>
            </div>
          </div>
          <div className="form-inline">
            <label className="field-sm">
              Angkatan
              <input
                type="number"
                min="2015"
                max="2040"
                value={promoteAngkatan}
                onChange={e => setPromoteAngkatan(e.target.value)}
              />
            </label>
            <button type="button" className="button-secondary" disabled={busy} onClick={() => void runPromote("preview")}>
              Pratinjau kenaikan
            </button>
            {promotePreview && promotePreview.affectedCount > 0 ? (
              <button type="button" disabled={busy} onClick={() => void runPromote("commit")}>
                Jalankan kenaikan ({promotePreview.affectedCount} murid)
              </button>
            ) : null}
          </div>
          {promotePreview ? (
            <p className="empty-state" style={{ marginTop: "0.85rem" }}>
              Angkatan {promotePreview.angkatan}: {promotePreview.summary.toTingkat11} naik ke kelas 11 ·{" "}
              {promotePreview.summary.toTingkat12} naik ke kelas 12 · {promotePreview.summary.toLulus} lulus
            </p>
          ) : null}
        </section>
      ) : null}

      {canEdit ? (
        <MobileActionBar>
          <a href="#form-murid" className="dt-mobile-primary">
            Tambah murid
          </a>
        </MobileActionBar>
      ) : null}
    </div>
  );
}
