/**
 * Notifikasi event-driven eRapor. Dibuat tepat sekali saat kejadian nyata terjadi
 * (deduplikasi melalui `eventKey` unik). Membuka atau memuat ulang dashboard hanya membaca,
 * tidak pernah membuat notifikasi baru.
 * Isi notifikasi tidak boleh membocorkan nilai atau data siswa ke penerima yang tidak berwenang.
 */
import type { Aktor, Peran } from "./akses";

export const JENIS_NOTIFIKASI = [
  "FEEDBACK_BARU",
  "FEEDBACK_BALASAN",
  "RAPOR_DIAJUKAN",
  "RAPOR_REVISI",
  "RAPOR_DISETUJUI",
  "RAPOR_TERBIT",
  "TINDAK_LANJUT_DITUGASKAN",
  "TINDAK_LANJUT_DIPERBARUI",
] as const;
export type JenisNotifikasi = (typeof JENIS_NOTIFIKASI)[number];

export const LABEL_JENIS_NOTIFIKASI: Readonly<Record<JenisNotifikasi, string>> = {
  FEEDBACK_BARU: "Feedback baru",
  FEEDBACK_BALASAN: "Balasan feedback",
  RAPOR_DIAJUKAN: "Rapor diajukan",
  RAPOR_REVISI: "Permintaan revisi rapor",
  RAPOR_DISETUJUI: "Rapor disetujui",
  RAPOR_TERBIT: "Rapor diterbitkan",
  TINDAK_LANJUT_DITUGASKAN: "Tindak lanjut ditugaskan",
  TINDAK_LANJUT_DIPERBARUI: "Tindak lanjut diperbarui",
};

export type Notifikasi = {
  readonly id: string;
  readonly eventKey: string;
  readonly penerimaSub: string | null;
  readonly penerimaGuruId: string | null;
  readonly penerimaPeran: Peran | null;
  readonly penerimaSiswaId: string | null;
  readonly jenis: JenisNotifikasi;
  readonly judul: string;
  readonly ringkasan: string;
  readonly tautan: string;
  readonly dibacaPada: string | null;
  readonly dibuatPada: string;
};

/**
 * Pencocokan ketat penerima notifikasi agar isi tidak bocor lintas peran, guru, atau siswa.
 */
export function notifikasiUntukAktor(n: Notifikasi, a: Aktor): boolean {
  if (n.penerimaSub) return n.penerimaSub === a.sub;
  if (n.penerimaSiswaId) return a.peran === "SISWA" && a.siswaId === n.penerimaSiswaId;
  if (n.penerimaGuruId) return (a.peran === "GURU" || a.peran === "BK") && a.guruId === n.penerimaGuruId;
  if (n.penerimaPeran) return a.peran === n.penerimaPeran;
  return false;
}
