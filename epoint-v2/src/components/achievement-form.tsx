"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type StudentOption = {
  readonly id: number;
  readonly nis: string;
  readonly nama: string;
  readonly namaKelas: string;
};

type AchievementCategoryOption = {
  readonly id: number;
  readonly kode: string;
  readonly namaPrestasi: string;
  readonly tingkat: string;
  readonly poin: number;
};

export function AchievementForm({
  students,
  categories,
  initialStudentId,
  defaultDate,
}: {
  readonly students: readonly StudentOption[];
  readonly categories: readonly AchievementCategoryOption[];
  readonly initialStudentId?: number;
  readonly defaultDate: string;
}) {
  const router = useRouter();
  const [siswaId, setSiswaId] = useState<number>(initialStudentId || students[0]?.id || 0);
  const [kategoriId, setKategoriId] = useState<number>(categories[0]?.id || 0);
  const [tanggal, setTanggal] = useState(defaultDate);
  const [keterangan, setKeterangan] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "danger"; text: string } | null>(
    null,
  );

  const selectedCategory = categories.find((c) => c.id === kategoriId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!siswaId || !kategoriId) {
      setFeedback({ type: "danger", text: "Siswa dan kategori prestasi wajib dipilih." });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/achievements", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ siswaId, kategoriId, tanggal, keterangan }),
      });
      const data = (await res.json()) as {
        error?: string;
        poin?: number;
        siswaNama?: string;
        namaKelas?: string;
      };
      if (!res.ok) {
        setFeedback({ type: "danger", text: data.error || "Gagal mencatat prestasi." });
        return;
      }

      setFeedback({
        type: "success",
        text: `Data prestasi untuk ${data.siswaNama} (${data.namaKelas}) berhasil dicatat (+${data.poin} poin).`,
      });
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
          <h2 className="card-title">Form Input Prestasi</h2>
          <p className="card-sub">Penghargaan akademik, kejuruan, atau keaktifan positif siswa</p>
        </div>
        <span className="badge badge-success">
          Tambahan: +{selectedCategory?.poin ?? 0} Poin
        </span>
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
          <label htmlFor="achievement-student">Pilih Siswa</label>
          <select
            id="achievement-student"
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
          <label htmlFor="achievement-category">Jenis Prestasi / Apresiasi</label>
          <select
            id="achievement-category"
            className="select"
            value={kategoriId}
            onChange={(e) => setKategoriId(Number(e.target.value))}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                [{c.kode}] {c.namaPrestasi} ({c.tingkat}, +{c.poin} poin)
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="achievement-date">Tanggal Pencapaian</label>
          <input
            id="achievement-date"
            type="date"
            className="input"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="achievement-notes">Keterangan</label>
          <textarea
            id="achievement-notes"
            className="textarea"
            maxLength={500}
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            placeholder="Nomor piagam, nama lomba, atau rincian apresiasi (opsional)"
          />
        </div>

        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? "Menyimpan..." : "Simpan Prestasi"}
        </button>
      </div>
    </form>
  );
}
