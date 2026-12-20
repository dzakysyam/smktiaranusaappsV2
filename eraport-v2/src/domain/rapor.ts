/**
 * Alur rapor kelas: guru mapel menetapkan nilai final -> wali kelas mengajukan -> Kepala Sekolah
 * memberi feedback (minta revisi / setujui) -> wali kelas menerbitkan -> siswa melihat rapornya.
 * Alur ini mengikuti urutan pada master prompt dan perlu dikonfirmasi dengan SOP sekolah.
 */

export type StatusRapor = "DRAF" | "DIAJUKAN" | "PERLU_REVISI" | "DISETUJUI" | "TERBIT";
export type AksiRapor = "AJUKAN" | "MINTA_REVISI" | "SETUJUI" | "TERBITKAN";

export const LABEL_STATUS_RAPOR: Readonly<Record<StatusRapor, string>> = {
  DRAF: "Draf",
  DIAJUKAN: "Menunggu tinjauan Kepala Sekolah",
  PERLU_REVISI: "Perlu revisi",
  DISETUJUI: "Disetujui, siap terbit",
  TERBIT: "Terbit untuk siswa",
};

export type RaporKelas = {
  readonly periodeId: string;
  readonly kelasId: string;
  readonly status: StatusRapor;
  readonly diperbaruiPada: string;
};

export type FeedbackRapor = {
  readonly id: string;
  readonly periodeId: string;
  readonly kelasId: string;
  readonly aksi: AksiRapor;
  readonly statusBaru: StatusRapor;
  readonly catatan: string | null;
  readonly oleh: string;
  readonly olehNama: string;
  readonly olehPeran: string;
  readonly pada: string;
};

const ATURAN: Readonly<Record<AksiRapor, { dari: readonly StatusRapor[]; ke: StatusRapor; oleh: "WALI" | "KEPALA_SEKOLAH" }>> = {
  AJUKAN: { dari: ["DRAF", "PERLU_REVISI"], ke: "DIAJUKAN", oleh: "WALI" },
  MINTA_REVISI: { dari: ["DIAJUKAN"], ke: "PERLU_REVISI", oleh: "KEPALA_SEKOLAH" },
  SETUJUI: { dari: ["DIAJUKAN"], ke: "DISETUJUI", oleh: "KEPALA_SEKOLAH" },
  TERBITKAN: { dari: ["DISETUJUI"], ke: "TERBIT", oleh: "WALI" },
};

export function aturanAksi(aksi: AksiRapor) {
  return ATURAN[aksi];
}

export function periksaAksiRapor(
  status: StatusRapor,
  aksi: AksiRapor,
  pelaku: "WALI" | "KEPALA_SEKOLAH",
  opsi: { nilaiLengkap: boolean; catatan: string },
): string | null {
  const a = ATURAN[aksi];
  if (a.oleh !== pelaku) return "Peran Anda tidak menjalankan langkah ini.";
  if (!a.dari.includes(status)) return `Rapor berstatus "${LABEL_STATUS_RAPOR[status]}", langkah ini belum bisa dilakukan.`;
  if (aksi === "AJUKAN" && !opsi.nilaiLengkap) return "Semua nilai kelas harus final sebelum diajukan.";
  if (aksi === "MINTA_REVISI" && !opsi.catatan.trim()) return "Tulis catatan revisi untuk wali kelas.";
  return null;
}

/** Nilai terkunci setelah diajukan, agar yang ditinjau Kepala Sekolah sama dengan yang terbit. */
export function nilaiTerkunci(status: StatusRapor): boolean {
  return status === "DIAJUKAN" || status === "DISETUJUI" || status === "TERBIT";
}
