/**
 * Tindak lanjut akademik (pemeriksaan nilai, remedial, ujian susulan, konsultasi akademik).
 * Setiap perubahan dicatat ke riwayat (siapa, kapan, dari status apa ke apa).
 * Tidak ada pengiriman pesan otomatis ke siswa/orang tua atau layanan eksternal.
 */

export const STATUS_TINDAK_LANJUT = ["PERLU_DITINJAU", "DIJADWALKAN", "BERJALAN", "SELESAI", "DIBATALKAN"] as const;
export type StatusTindakLanjut = (typeof STATUS_TINDAK_LANJUT)[number];

export const KATEGORI_TINDAK_LANJUT = ["KLARIFIKASI_NILAI", "REMEDIAL", "UJIAN_SUSULAN", "KONSULTASI_AKADEMIK"] as const;
export type KategoriTindakLanjut = (typeof KATEGORI_TINDAK_LANJUT)[number];

export type SumberTindakLanjut = "BAWAH_AMBANG" | "CATATAN_UJIAN";

export const LABEL_STATUS_TL: Readonly<Record<StatusTindakLanjut, string>> = {
  PERLU_DITINJAU: "Perlu ditinjau",
  DIJADWALKAN: "Dijadwalkan",
  BERJALAN: "Berjalan",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
};

export const LABEL_KATEGORI_TL: Readonly<Record<KategoriTindakLanjut, string>> = {
  KLARIFIKASI_NILAI: "Klarifikasi nilai",
  REMEDIAL: "Remedial",
  UJIAN_SUSULAN: "Ujian susulan",
  KONSULTASI_AKADEMIK: "Konsultasi akademik",
};

export type TindakLanjut = {
  readonly id: string;
  readonly periodeId: string;
  readonly siswaId: string;
  readonly mapelId: string;
  readonly ujianId: string | null;
  readonly sumber: SumberTindakLanjut;
  readonly kategori: KategoriTindakLanjut;
  readonly penanggungJawabGuruId: string;
  readonly catatan: string;
  /** YYYY-MM-DD */
  readonly rencanaTanggal: string | null;
  readonly selesaiTanggal: string | null;
  readonly status: StatusTindakLanjut;
  readonly hasil: string | null;
  readonly dibuatOleh: string;
  readonly dibuatPada: string;
  readonly diperbaruiPada: string;
};

export type RiwayatTindakLanjut = {
  readonly id: string;
  readonly tindakLanjutId: string;
  readonly statusLama: StatusTindakLanjut | null;
  readonly statusBaru: StatusTindakLanjut;
  readonly catatan: string | null;
  readonly oleh: string;
  readonly olehNama: string;
  readonly pada: string;
};

const TRANSISI: Readonly<Record<StatusTindakLanjut, readonly StatusTindakLanjut[]>> = {
  PERLU_DITINJAU: ["DIJADWALKAN", "BERJALAN", "SELESAI", "DIBATALKAN"],
  DIJADWALKAN: ["BERJALAN", "SELESAI", "DIBATALKAN"],
  BERJALAN: ["SELESAI", "DIBATALKAN"],
  SELESAI: [],
  DIBATALKAN: [],
};

export function statusTerbuka(s: StatusTindakLanjut): boolean {
  return s !== "SELESAI" && s !== "DIBATALKAN";
}

export function langkahBerikut(s: StatusTindakLanjut): readonly StatusTindakLanjut[] {
  return TRANSISI[s];
}

const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

function tanggalSah(v: string | null | undefined): boolean {
  if (!v) return false;
  if (!TANGGAL.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function rapikanTeks(v: unknown, maks: number): string {
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, maks) : "";
}

export type PerubahanTindakLanjut = {
  readonly status: StatusTindakLanjut;
  readonly rencanaTanggal?: string | null;
  readonly selesaiTanggal?: string | null;
  readonly hasil?: string | null;
  readonly catatan?: string | null;
};

/** Mengembalikan pesan galat berbahasa Indonesia, atau null bila sah. */
export function periksaPerubahan(lama: TindakLanjut, p: PerubahanTindakLanjut): string | null {
  if (p.status !== lama.status && !TRANSISI[lama.status].includes(p.status)) {
    return `Status "${LABEL_STATUS_TL[lama.status]}" tidak bisa diubah ke "${LABEL_STATUS_TL[p.status]}".`;
  }
  if (!statusTerbuka(lama.status)) return "Tindak lanjut ini sudah ditutup.";
  const rencana = p.rencanaTanggal ?? lama.rencanaTanggal;
  if (p.status === "DIJADWALKAN" && !tanggalSah(rencana)) return "Isi tanggal rencana untuk status Dijadwalkan.";
  if (p.status === "SELESAI") {
    if (!rapikanTeks(p.hasil ?? lama.hasil, 500)) return "Isi hasil tindak lanjut sebelum menandai selesai.";
    if (!tanggalSah(p.selesaiTanggal ?? null)) return "Isi tanggal selesai.";
  }
  if (p.status === "DIBATALKAN" && !rapikanTeks(p.catatan, 300)) return "Tulis alasan pembatalan.";
  return null;
}

export function periksaBaru(input: { kategori: unknown; catatan: unknown; rencanaTanggal?: unknown }): string | null {
  if (!KATEGORI_TINDAK_LANJUT.includes(input.kategori as KategoriTindakLanjut)) return "Pilih kategori tindak lanjut.";
  if (!rapikanTeks(input.catatan, 500)) return "Tulis catatan singkat.";
  if (input.rencanaTanggal != null && input.rencanaTanggal !== "" && !tanggalSah(String(input.rencanaTanggal))) {
    return "Format tanggal rencana tidak sah.";
  }
  return null;
}
