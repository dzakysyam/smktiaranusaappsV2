"use client";

import { useState } from "react";
import { Download, Plus, Trash2, Upload } from "lucide-react";
import { DEFAULT_PERIOD_LABEL, escapeCsvCell } from "@/lib/riasec-instrument";
import type { MasterStudentRecord } from "@/lib/repository";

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
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function reload() {
    const res = await fetch("/api/v1/students", { cache: "no-store" });
    if (res.ok) {
      const body = (await res.json()) as { data?: { students?: MasterStudentRecord[] } };
      if (body.data?.students) setStudents(body.data.students);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!nis.trim() || !nama.trim() || !kelas.trim()) return;
    setSaving(true);
    setStatusMsg(null);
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
        setStatusMsg(body?.error ?? "Gagal menyimpan data siswa.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkImport(e: React.FormEvent) {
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
        periode: DEFAULT_PERIOD_LABEL,
      }));
    if (items.length === 0) {
      setStatusMsg("Format baris belum terbaca. Gunakan format: NIS,Nama,Kelas,L/P");
      return;
    }
    setSaving(true);
    setStatusMsg(null);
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
        setStatusMsg("Gagal mengimpor daftar siswa.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/v1/students?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setStudents((prev) => prev.filter((s) => s.id !== id));
    }
  }

  function downloadTemplate() {
    const lines = [
      ["NIS", "Nama", "Kelas", "JK"],
      ["2627.10.001", "Contoh Siswa Pertama", "X TJKT 1", "L"],
      ["2627.10.002", "Contoh Siswa Kedua", "X MPLB 1", "P"],
    ]
      .map((row) => row.map((c) => escapeCsvCell(c)).join(","))
      .join("\n");
    const blob = new Blob([`\uFEFF${lines}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-master-siswa-riasec.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const filtered = students.filter((s) => {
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
        <div className="rounded-xl border border-[#D9E1D9] bg-[#E7F2EF] px-4 py-3 text-sm font-medium text-[#0B5146]">
          {statusMsg}
        </div>
      ) : null}

      {canEdit ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form
            onSubmit={handleAdd}
            className="rounded-2xl border border-[#D9E1D9] bg-white p-5 space-y-3"
          >
            <h2 className="text-base font-bold text-[#182820]">Tambah / Perbarui Siswa</h2>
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
            onSubmit={handleBulkImport}
            className="rounded-2xl border border-[#D9E1D9] bg-white p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#182820]">Impor Massal (CSV / Tempel Excel)</h2>
              <button
                type="button"
                onClick={downloadTemplate}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B5146] hover:underline"
              >
                <Download size={14} /> Template CSV
              </button>
            </div>
            <textarea
              rows={3}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={"Tempel baris dengan format: NIS,Nama,Kelas,L/P\n2627.10.001,Ahmad Fauzi,X TJKT 1,L"}
              className="w-full rounded-xl border border-[#D9E1D9] p-3 text-xs"
            />
            <button
              type="submit"
              disabled={saving || !bulkText.trim()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#0B5146] px-5 text-sm font-semibold text-[#0B5146] hover:bg-[#E7F2EF] disabled:opacity-50"
            >
              <Upload size={16} />
              <span>Impor daftar siswa</span>
            </button>
          </form>
        </div>
      ) : null}

      <section className="rounded-2xl border border-[#D9E1D9] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#182820]">
            Populasi Master Siswa ({filtered.length})
          </h2>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari NIS, nama, atau kelas..."
            className="min-h-[44px] w-full rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] px-3.5 text-sm sm:max-w-xs"
          />
        </div>

        {filtered.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-[#D9E1D9] bg-[#F7F6F1] p-6 text-center text-sm text-[#45594F]">
            Belum ada data master siswa. Data akan otomatis bertambah saat siswa mengisi asesmen atau saat Guru BK mengimpor daftar kelas.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#D9E1D9] text-xs font-semibold text-[#45594F]">
                  <th className="py-2.5 pr-3">NIS</th>
                  <th className="py-2.5 pr-3">Nama Siswa</th>
                  <th className="py-2.5 pr-3">Kelas</th>
                  <th className="py-2.5 pr-3">JK</th>
                  {canEdit ? <th className="py-2.5 text-right">Aksi</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9E1D9]">
                {filtered.map((s) => (
                  <tr key={s.id}>
                    <td className="tabular py-2.5 pr-3 text-[#45594F]">{s.nis}</td>
                    <td className="py-2.5 pr-3 font-semibold text-[#182820]">{s.nama}</td>
                    <td className="py-2.5 pr-3 text-[#45594F]">{s.kelas}</td>
                    <td className="py-2.5 pr-3 text-[#45594F]">{s.jenisKelamin}</td>
                    {canEdit ? (
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(s.id)}
                          aria-label={`Hapus ${s.nama}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#b42318] hover:bg-[#fef3f2]"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
