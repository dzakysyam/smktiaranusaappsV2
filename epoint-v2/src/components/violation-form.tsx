"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type StudentOption = {
  readonly id: number;
  readonly nis: string;
  readonly nama: string;
  readonly namaKelas: string;
  readonly jurusan: string;
};

type ViolationCategoryOption = {
  readonly id: number;
  readonly kode: string;
  readonly kategori: string;
  readonly namaPelanggaran: string;
  readonly tingkat: string;
  readonly poin: number;
};

export function ViolationForm({
  students,
  categories,
  initialStudentId,
  defaultDate,
}: {
  readonly students: readonly StudentOption[];
  readonly categories: readonly ViolationCategoryOption[];
  readonly initialStudentId?: number;
  readonly defaultDate: string;
}) {
  const router = useRouter();
  const [siswaId, setSiswaId] = useState<number>(initialStudentId || students[0]?.id || 0);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [tanggal, setTanggal] = useState(defaultDate);
  const [keterangan, setKeterangan] = useState("");
  const [query, setQuery] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "danger"; text: string } | null>(
    null,
  );

  const filteredCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.kode.toLowerCase().includes(q) ||
        c.namaPelanggaran.toLowerCase().includes(q) ||
        c.kategori.toLowerCase().includes(q),
    );
  }, [categories, query]);

  const totalPoin = useMemo(() => {
    const selected = new Set(selectedIds);
    return categories.filter((c) => selected.has(c.id)).reduce((sum, c) => sum + c.poin, 0);
  }, [categories, selectedIds]);

  function toggleCategory(id: number) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!siswaId || selectedIds.length === 0) {
      setFeedback({
        type: "danger",
        text: "Pilih siswa dan minimal satu jenis pelanggaran sebelum menyimpan.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/violations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          siswaId,
          kategoriIds: selectedIds,
          tanggal,
          keterangan,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        insertedCount?: number;
        totalPoin?: number;
        siswaNama?: string;
        namaKelas?: string;
      };
      if (!res.ok) {
        setFeedback({ type: "danger", text: data.error || "Gagal menyimpan pelanggaran." });
        return;
      }

      setFeedback({
        type: "success",
        text: `Berhasil mencatat ${data.insertedCount} pelanggaran untuk ${data.siswaNama} (${data.namaKelas}) dengan pengurangan -${data.totalPoin} poin.`,
      });
      setSelectedIds([]);
      setKeterangan("");
      router.refresh();
    } catch {
      setFeedback({ type: "danger", text: "Terjadi gangguan jaringan saat menyimpan data." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <div className="card-head">
        <div>
          <h2 className="card-title">Form Input Pelanggaran</h2>
          <p className="card-sub">Mendukung pencatatan satu atau beberapa pelanggaran sekaligus</p>
        </div>
        <span className="badge badge-danger">Total pengurangan: -{totalPoin} Poin</span>
      </div>

      {feedback && (
        <div
          className={`notice-banner ${feedback.type === "success" ? "is-success" : "is-danger"}`}
          role="status"
          style={{ marginBottom: 14 }}
        >
          {feedback.text}
        </div>
      )}

      <div className="breakdown-list">
        <div className="field">
          <label htmlFor="violation-student">Pilih Siswa</label>
          <select
            id="violation-student"
            className="select"
            value={siswaId}
            onChange={(e) => setSiswaId(Number(e.target.value))}
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.namaKelas} - {s.nama} ({s.nis})
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="violation-date">Tanggal Kejadian</label>
          <input
            id="violation-date"
            type="date"
            className="input"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="violation-filter">
            Jenis Pelanggaran ({selectedIds.length} dipilih)
          </label>
          <input
            id="violation-filter"
            type="search"
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kode atau nama pelanggaran..."
          />
          <div className="category-list" style={{ marginTop: 6 }}>
            {filteredCategories.map((c) => {
              const checked = selectedIds.includes(c.id);
              return (
                <label
                  key={c.id}
                  className={`category-item${checked ? " is-selected" : ""}`}
                >
                  <span className="category-left">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategory(c.id)}
                    />
                    <span>
                      <strong>[{c.kode}]</strong> {c.namaPelanggaran}
                      <div className="card-sub">
                        {c.kategori} · {c.tingkat}
                      </div>
                    </span>
                  </span>
                  <span className="badge badge-danger">-{c.poin}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="field">
          <label htmlFor="violation-notes">Keterangan Tambahan</label>
          <textarea
            id="violation-notes"
            className="textarea"
            maxLength={500}
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            placeholder="Catatan singkat kejadian atau lokasi (opsional)"
          />
        </div>

        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting
            ? "Menyimpan..."
            : `Simpan (${selectedIds.length} Pelanggaran · -${totalPoin} Poin)`}
        </button>
      </div>
    </form>
  );
}
