"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Power,
  Trash2,
  Upload,
} from "lucide-react";
import { DEFAULT_PERIOD_LABEL } from "@/lib/riasec-instrument";
import type { MasterStudentRecord, StudentStatus } from "@/lib/repository";

type PreviewRow = {
  rowNumber: number;
  nis: string;
  nama: string;
  kelas: string;
  jenisKelamin: "L" | "P";
  status: StudentStatus;
};

type RowError = {
  rowNumber: number;
  nis?: string;
  message: string;
};

type ImportPreviewResult = {
  mode: "preview";
  periodLabel: string;
  totalRows: number;
  validCount: number;
  errorCount: number;
  errors: RowError[];
  preview: PreviewRow[];
};

type ImportCommitResult = {
  mode: "commit";
  periodLabel: string;
  totalRows: number;
  savedCount: number;
  errorCount: number;
  errors: RowError[];
};

export function MasterStudentsClient({
  initialStudents,
  canEdit,
}: {
  initialStudents: MasterStudentRecord[];
  canEdit: boolean;
}) {
  const [students, setStudents] = useState<MasterStudentRecord[]>(initialStudents);
  const [nis, setNis] = useState("");
  const [nama, setNama] = useState("");
  const [kelas, setKelas] = useState("");
  const [jenisKelamin, setJenisKelamin] = useState<"L" | "P">("L");
  const [bulkText, setBulkText] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | StudentStatus>("ALL");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingNis, setTogglingNis] = useState<string | null>(null);

  // File import states
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [previewData, setPreviewData] = useState<ImportPreviewResult | null>(null);

  async function reload() {
    const res = await fetch("/api/v1/students", { cache: "no-store" });
    if (res.ok) {
      const body = (await res.json()) as { data?: { students?: MasterStudentRecord[] } };
      if (body.data?.students) setStudents(body.data.students);
    }
  }

  async function handleFileImport(mode: "preview" | "commit") {
    if (!selectedFile) {
      setErrorMsg("Pilih berkas Excel (.xlsx) atau CSV (.csv) terlebih dahulu.");
      return;
    }
    setImportBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("mode", mode);
      fd.append("periode", DEFAULT_PERIOD_LABEL);
      const res = await fetch("/api/v1/students/import", {
        method: "POST",
        body: fd,
      });
      const body = (await res.json().catch(() => null)) as {
        data?: ImportPreviewResult | ImportCommitResult;
        error?: string;
      } | null;

      if (!res.ok || !body?.data) {
        setErrorMsg(body?.error ?? "Gagal memproses berkas impor siswa.");
        return;
      }

      if (body.data.mode === "preview") {
        setPreviewData(body.data);
      } else {
        setPreviewData(null);
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
        setStatusMsg(
          `Impor massal selesai: ${body.data.savedCount} siswa tersimpan${
            body.data.errorCount > 0 ? ` (${body.data.errorCount} baris dilewati karena tidak valid)` : ""
          }.`,
        );
        await reload();
      }
    } catch {
      setErrorMsg("Gagal terhubung ke server saat memproses berkas impor.");
    } finally {
      setImportBusy(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!nis.trim() || !nama.trim() || !kelas.trim()) return;
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/students", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          nis: nis.trim(),
          nama: nama.trim(),
          kelas: kelas.trim(),
          jenisKelamin,
          periode: DEFAULT_PERIOD_LABEL,
          status: "AKTIF",
        }),
      });
      if (res.ok) {
        setNis("");
        setNama("");
        setKelas("");
        setStatusMsg("Data siswa tersimpan.");
        await reload();
      } else {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setErrorMsg(body?.error ?? "Gagal menyimpan data siswa.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkTextImport(e: React.FormEvent) {
    e.preventDefault();
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const items = lines
      .map((line) => line.split(/[,;\t]/).map((c) => c.trim()))
      .filter((cols) => cols.length >= 3 && cols[0]!.toLowerCase() !== "nis")
      .map((cols) => ({
        nis: cols[0]!,
        nama: cols[1]!,
        kelas: cols[2]!,
        jenisKelamin: (cols[3]?.toUpperCase().startsWith("P") ? "P" : "L") as "L" | "P",
        status: (cols[4]?.toUpperCase() === "NONAKTIF" ? "NONAKTIF" : "AKTIF") as StudentStatus,
        periode: DEFAULT_PERIOD_LABEL,
      }));
    if (items.length === 0) {
      setErrorMsg("Format baris belum terbaca. Gunakan format: NIS,Nama,Kelas,L/P");
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/students", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items }),
      });
      if (res.ok) {
        setBulkText("");
        setStatusMsg(`Berhasil mengimpor ${items.length} siswa.`);
        await reload();
      } else {
        setErrorMsg("Gagal mengimpor daftar siswa.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(student: MasterStudentRecord) {
    const nextStatus: StudentStatus = student.status === "AKTIF" ? "NONAKTIF" : "AKTIF";
    setTogglingNis(student.nis);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/v1/students", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          nis: student.nis,
          status: nextStatus,
          periode: student.periode || DEFAULT_PERIOD_LABEL,
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { student?: MasterStudentRecord };
        error?: string;
      } | null;
      if (!res.ok || !body?.data?.student) {
        setErrorMsg(body?.error ?? "Gagal mengubah status siswa.");
        return;
      }
      const updated = body.data.student;
      setStudents((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setStatusMsg(
        nextStatus === "AKTIF"
          ? `${student.nama} diaktifkan kembali dan masuk hitungan dasbor.`
          : `${student.nama} dinonaktifkan dan dikecualikan dari hitungan aktif dasbor.`,
      );
    } catch {
      setErrorMsg("Gagal terhubung ke server saat mengubah status siswa.");
    } finally {
      setTogglingNis(null);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/v1/students?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setStudents((prev) => prev.filter((s) => s.id !== id));
    }
  }

  const activeCount = students.filter((s) => s.status === "AKTIF").length;
  const inactiveCount = students.length - activeCount;

  const filtered = students.filter((s) => {
    if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.nama.toLowerCase().includes(q) ||
      s.nis.toLowerCase().includes(q) ||
      s.kelas.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {statusMsg ? (
        <div
          role="status"
          className="rounded-xl border border-[#b7e4c7] bg-[#E7F2EF] px-4 py-3 text-sm font-medium text-[#0B5146]"
        >
          {statusMsg}
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-sm font-medium text-[#b42318]"
        >
          {errorMsg}
        </div>
      ) : null}

      {canEdit ? (
        <div className="space-y-5">
          {/* Primary Front-and-Center: Impor Massal File Excel (.xlsx) / CSV (Direkomendasikan) */}
          <section className="rounded-2xl border-2 border-[#0B5146]/25 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-[#182820]">
                    Impor Massal File Excel (.xlsx) / CSV
                  </h2>
                  <span className="rounded-full bg-[#E7F2EF] px-2.5 py-0.5 text-[11px] font-bold text-[#0B5146]">
                    Direkomendasikan
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#45594F]">
                  Unduh template Excel, isi data hingga 2.000 siswa (NIS sebagai teks, Nama, Kelas, L/P, Status), lalu pratinjau sebelum menerapkan.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/api/v1/students/template?format=xlsx"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#0B5146] px-4 text-xs font-semibold text-white no-underline hover:bg-[#083E35]"
                >
                  <FileSpreadsheet size={15} aria-hidden="true" />
                  <span>Template Excel (.xlsx)</span>
                </a>
                <a
                  href="/api/v1/students/template?format=csv"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#D9E1D9] bg-[#F7F6F1] px-4 text-xs font-semibold text-[#182820] no-underline hover:bg-[#E7F2EF]"
                >
                  <Download size={15} aria-hidden="true" />
                  <span>Template CSV</span>
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[#D9E1D9] bg-[#F7F6F1] p-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setSelectedFile(f);
                  setPreviewData(null);
                  setErrorMsg(null);
                }}
                className="block max-w-full text-xs text-[#182820] file:mr-3 file:rounded-full file:border-0 file:bg-[#0B5146] file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[#083E35]"
              />
              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                <button
                  type="button"
                  disabled={!selectedFile || importBusy}
                  onClick={() => void handleFileImport("preview")}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#0B5146] bg-white px-4 text-xs font-semibold text-[#0B5146] hover:bg-[#E7F2EF] disabled:opacity-50"
                >
                  <Upload size={14} aria-hidden="true" />
                  <span>{importBusy ? "Memproses..." : "Pratinjau & Validasi"}</span>
                </button>
                {previewData && previewData.validCount > 0 ? (
                  <button
                    type="button"
                    disabled={importBusy}
                    onClick={() => void handleFileImport("commit")}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#0B5146] px-4 text-xs font-semibold text-white hover:bg-[#083E35] disabled:opacity-50"
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>Terapkan Impor ({previewData.validCount} Siswa)</span>
                  </button>
                ) : null}
              </div>
            </div>

            {previewData ? (
              <div className="space-y-3 rounded-xl border border-[#D9E1D9] bg-[#FAFAF7] p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-[#F7F6F1] px-3 py-1 text-[#182820]">
                    Total baris: {previewData.totalRows}
                  </span>
                  <span className="rounded-full bg-[#E7F2EF] px-3 py-1 text-[#0B5146]">
                    Valid siap simpan: {previewData.validCount}
                  </span>
                  {previewData.errorCount > 0 ? (
                    <span className="rounded-full bg-[#fef3f2] px-3 py-1 text-[#b42318]">
                      Perlu diperbaiki: {previewData.errorCount}
                    </span>
                  ) : null}
                </div>

                {previewData.errors.length > 0 ? (
                  <div className="rounded-xl border border-[#fecdca] bg-[#fef3f2] p-3 text-xs text-[#b42318]">
                    <p className="flex items-center gap-1.5 font-bold">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>Peringatan Validasi Baris ({previewData.errorCount}):</span>
                    </p>
                    <ul className="mt-1.5 max-h-36 list-disc space-y-0.5 overflow-y-auto pl-5">
                      {previewData.errors.map((err, i) => (
                        <li key={`${err.rowNumber}-${i}`}>
                          Baris {err.rowNumber}
                          {err.nis ? ` (NIS ${err.nis})` : ""}: {err.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {previewData.preview.length > 0 ? (
                  <div className="overflow-x-auto">
                    <p className="mb-2 text-xs font-semibold text-[#45594F]">
                      Pratinjau {previewData.preview.length} baris valid pertama:
                    </p>
                    <table className="w-full min-w-[500px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#D9E1D9] text-[#45594F]">
                          <th className="py-1.5 pr-3">Baris</th>
                          <th className="py-1.5 pr-3">NIS</th>
                          <th className="py-1.5 pr-3">Nama</th>
                          <th className="py-1.5 pr-3">Kelas</th>
                          <th className="py-1.5 pr-3">JK</th>
                          <th className="py-1.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7ECE7]">
                        {previewData.preview.map((row) => (
                          <tr key={`${row.rowNumber}-${row.nis}`}>
                            <td className="tabular py-1.5 pr-3 text-[#45594F]">{row.rowNumber}</td>
                            <td className="tabular py-1.5 pr-3 font-medium text-[#182820]">{row.nis}</td>
                            <td className="py-1.5 pr-3 font-semibold text-[#182820]">{row.nama}</td>
                            <td className="py-1.5 pr-3 text-[#45594F]">{row.kelas}</td>
                            <td className="py-1.5 pr-3 text-[#45594F]">{row.jenisKelamin}</td>
                            <td className="py-1.5">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  row.status === "AKTIF"
                                    ? "bg-[#E7F2EF] text-[#0B5146]"
                                    : "bg-[#F3F4F6] text-[#4B5563]"
                                }`}
                              >
                                {row.status === "AKTIF" ? "Aktif" : "Nonaktif"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* Secondary Row: Tambah Siswa Satuan & Tempel Teks Cepat */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form
              onSubmit={handleAdd}
              className="rounded-2xl border border-[#D9E1D9] bg-white p-5 space-y-3"
            >
              <h2 className="text-base font-bold text-[#182820]">Tambah / Perbarui Siswa Satuan</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={nis}
                  onChange={(e) => setNis(e.target.value)}
                  placeholder="NIS (misal 2627.10.001)"
                  className="min-h-[44px] rounded-xl border border-[#D9E1D9] px-3 text-sm"
                />
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Nama lengkap"
                  className="min-h-[44px] rounded-xl border border-[#D9E1D9] px-3 text-sm"
                />
                <input
                  type="text"
                  required
                  value={kelas}
                  onChange={(e) => setKelas(e.target.value)}
                  placeholder="Kelas (misal X TJKT 1)"
                  className="min-h-[44px] rounded-xl border border-[#D9E1D9] px-3 text-sm"
                />
                <select
                  value={jenisKelamin}
                  onChange={(e) => setJenisKelamin(e.target.value as "L" | "P")}
                  className="min-h-[44px] rounded-xl border border-[#D9E1D9] bg-white px-3 text-sm"
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0B5146] px-5 text-sm font-semibold text-white hover:bg-[#083E35] disabled:opacity-50"
              >
                <Plus size={16} />
                <span>Simpan siswa</span>
              </button>
            </form>

            <form
              onSubmit={handleBulkTextImport}
              className="rounded-2xl border border-[#D9E1D9] bg-white p-5 space-y-3"
            >
              <div>
                <h2 className="text-base font-bold text-[#182820]">Tempel Cepat (Teks CSV / Tab)</h2>
                <p className="mt-0.5 text-xs text-[#45594F]">
                  Alternatif cepat untuk menempel beberapa baris langsung dari spreadsheet.
                </p>
              </div>
              <textarea
                rows={3}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={"NIS,Nama,Kelas,L/P\n2627.10.001,Ahmad Fauzi,X TJKT 1,L"}
                className="w-full rounded-xl border border-[#D9E1D9] p-3 text-xs"
              />
              <button
                type="submit"
                disabled={saving || !bulkText.trim()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#0B5146] px-5 text-sm font-semibold text-[#0B5146] hover:bg-[#E7F2EF] disabled:opacity-50"
              >
                <Upload size={16} />
                <span>Impor teks</span>
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <section className="rounded-2xl border border-[#D9E1D9] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#182820]">
              Populasi Master Siswa ({filtered.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#45594F]">
              {activeCount} aktif dihitung pada dasbor · {inactiveCount} nonaktif
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter status siswa"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "ALL" | StudentStatus)}
              className="min-h-[44px] rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] px-3 text-sm font-medium text-[#182820]"
            >
              <option value="ALL">Semua status ({students.length})</option>
              <option value="AKTIF">Aktif ({activeCount})</option>
              <option value="NONAKTIF">Nonaktif ({inactiveCount})</option>
            </select>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari NIS, nama, atau kelas..."
              className="min-h-[44px] w-full rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] px-3.5 text-sm sm:w-64"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-[#D9E1D9] bg-[#F7F6F1] p-6 text-center text-sm text-[#45594F]">
            Belum ada data master siswa pada saringan ini. Gunakan impor file Excel (.xlsx) atau tambahkan siswa secara satuan di atas.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#D9E1D9] text-xs font-semibold text-[#45594F]">
                  <th className="py-2.5 pr-3">NIS</th>
                  <th className="py-2.5 pr-3">Nama Siswa</th>
                  <th className="py-2.5 pr-3">Kelas</th>
                  <th className="py-2.5 pr-3">JK</th>
                  <th className="py-2.5 pr-3">Status</th>
                  {canEdit ? <th className="py-2.5 text-right">Aksi</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9E1D9]">
                {filtered.map((s) => {
                  const isActive = s.status === "AKTIF";
                  const isBusy = togglingNis === s.nis;
                  return (
                    <tr key={s.id} className={isActive ? "" : "opacity-75"}>
                      <td className="tabular py-2.5 pr-3 text-[#45594F]">{s.nis}</td>
                      <td className="py-2.5 pr-3 font-semibold text-[#182820]">{s.nama}</td>
                      <td className="py-2.5 pr-3 text-[#45594F]">{s.kelas}</td>
                      <td className="py-2.5 pr-3 text-[#45594F]">{s.jenisKelamin}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            isActive
                              ? "bg-[#E7F2EF] text-[#0B5146]"
                              : "bg-[#F3F4F6] text-[#4B5563]"
                          }`}
                        >
                          {isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      {canEdit ? (
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleStatus(s)}
                              className={`inline-flex min-h-[32px] items-center gap-1 rounded-full border px-3 text-xs font-semibold transition disabled:opacity-50 ${
                                isActive
                                  ? "border-[#D9E1D9] bg-[#F7F6F1] text-[#45594F] hover:border-[#b45309] hover:text-[#b45309]"
                                  : "border-[#0B5146] bg-[#E7F2EF] text-[#0B5146] hover:bg-[#0B5146] hover:text-white"
                              }`}
                            >
                              <Power size={13} aria-hidden="true" />
                              <span>{isBusy ? "..." : isActive ? "Nonaktifkan" : "Aktifkan"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(s.id)}
                              aria-label={`Hapus ${s.nama}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#b42318] hover:bg-[#fef3f2]"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      ) : null}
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
