/**
 * Feedback dua arah Guru/Wali Kelas <-> Kepala Sekolah terkait proses rapor atau kendala akademik.
 * Akses Kepala Sekolah tetap dikunci gerbang CR-003 sampai sekolah mengesahkan akses ERAPORT di Humanis.
 * Tidak ada pengiriman pesan otomatis ke siswa atau orang tua melalui kanal luar aplikasi.
 */
import type { Aktor, Peran } from "./akses";

export const STATUS_FEEDBACK = ["BARU", "DIBALAS", "PERLU_TINDAK_LANJUT", "SELESAI"] as const;
export type StatusFeedback = (typeof STATUS_FEEDBACK)[number];

export const KATEGORI_FEEDBACK = ["PROSES_RAPOR", "KENDALA_AKADEMIK", "PERTANYAAN", "ARAHAN"] as const;
export type KategoriFeedback = (typeof KATEGORI_FEEDBACK)[number];

export const LABEL_STATUS_FEEDBACK: Readonly<Record<StatusFeedback, string>> = {
  BARU: "Baru",
  DIBALAS: "Dibalas",
  PERLU_TINDAK_LANJUT: "Perlu tindak lanjut",
  SELESAI: "Selesai",
};

export const LABEL_KATEGORI_FEEDBACK: Readonly<Record<KategoriFeedback, string>> = {
  PROSES_RAPOR: "Proses rapor",
  KENDALA_AKADEMIK: "Kendala akademik",
  PERTANYAAN: "Pertanyaan",
  ARAHAN: "Arahan",
};

export type FeedbackUtas = {
  readonly id: string;
  readonly periodeId: string;
  readonly kelasId: string | null;
  readonly mapelId: string | null;
  readonly kategori: KategoriFeedback;
  readonly subjek: string;
  readonly pengirimSub: string;
  readonly pengirimNama: string;
  readonly pengirimPeran: Peran;
  readonly pengirimGuruId: string | null;
  readonly penerimaPeran: "KEPALA_SEKOLAH" | "GURU";
  readonly penerimaGuruId: string | null;
  readonly status: StatusFeedback;
  readonly dibuatPada: string;
  readonly diperbaruiPada: string;
};

export type BalasanFeedback = {
  readonly id: string;
  readonly feedbackId: string;
  readonly isi: string;
  readonly olehSub: string;
  readonly olehNama: string;
  readonly olehPeran: Peran;
  readonly pada: string;
};

export type RiwayatFeedback = {
  readonly id: string;
  readonly feedbackId: string;
  readonly statusLama: StatusFeedback | null;
  readonly statusBaru: StatusFeedback;
  readonly catatan: string | null;
  readonly olehSub: string;
  readonly olehNama: string;
  readonly olehPeran: Peran;
  readonly pada: string;
};

export function rapikanTeksFeedback(v: unknown, maks: number): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, maks) : "";
}

export function validasiBuatFeedback(input: {
  kategori: unknown;
  subjek: unknown;
  isi: unknown;
  peranPengirim: Peran;
  penerimaGuruId: string | null;
}): string | null {
  if (!KATEGORI_FEEDBACK.includes(input.kategori as KategoriFeedback)) {
    return "Pilih kategori feedback yang valid.";
  }
  const subjek = rapikanTeksFeedback(input.subjek, 140);
  if (subjek.length < 4) return "Subjek feedback minimal 4 karakter.";
  const isi = typeof input.isi === "string" ? input.isi.trim() : "";
  if (isi.length < 5) return "Isi pesan feedback minimal 5 karakter.";
  if (isi.length > 2000) return "Isi pesan feedback maksimal 2000 karakter.";
  if (input.peranPengirim === "KEPALA_SEKOLAH" && !input.penerimaGuruId) {
    return "Pilih guru atau wali kelas penerima feedback.";
  }
  return null;
}

export function bolehUbahStatusFeedback(peran: Peran, dari: StatusFeedback, ke: StatusFeedback): boolean {
  if (dari === ke) return true;
  if (peran === "KEPALA_SEKOLAH") {
    return STATUS_FEEDBACK.includes(ke);
  }
  if (peran === "GURU") {
    return dari !== "SELESAI" && ke === "DIBALAS";
  }
  return false;
}

export function feedbackDalamCakupan(a: Aktor, u: FeedbackUtas): boolean {
  if (a.peran === "KEPALA_SEKOLAH") return true;
  if (a.peran !== "GURU") return false;
  if (u.pengirimSub === a.sub) return true;
  if (a.guruId && (u.pengirimGuruId === a.guruId || u.penerimaGuruId === a.guruId)) return true;
  if (u.kelasId && a.kelasWali.includes(u.kelasId)) return true;
  return false;
}
