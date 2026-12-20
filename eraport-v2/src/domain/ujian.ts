/**
 * Catatan keikutsertaan UJIAN (bukan presensi umum).
 * Aturan inti: nilai kosong TIDAK PERNAH diartikan tidak ikut ujian. Status "tidak ikut" hanya ada
 * bila petugas berwenang mencatatnya. Alasan disimpan hanya bila memang dicatat.
 */
import type { Nilai } from "./nilai";

export type StatusCatatanUjian = "BELUM_DIVERIFIKASI" | "TIDAK_IKUT" | "SUSULAN_DIJADWALKAN" | "SUSULAN_SELESAI";

export const LABEL_CATATAN_UJIAN: Readonly<Record<StatusCatatanUjian, string>> = {
  BELUM_DIVERIFIKASI: "Belum diverifikasi",
  TIDAK_IKUT: "Tidak mengikuti ujian",
  SUSULAN_DIJADWALKAN: "Ujian susulan dijadwalkan",
  SUSULAN_SELESAI: "Ujian susulan selesai",
};

export type Ujian = {
  readonly id: string;
  readonly periodeId: string;
  readonly mapelId: string;
  readonly nama: string;
  /** YYYY-MM-DD (Asia/Jakarta). */
  readonly tanggal: string;
};

export type CatatanUjian = {
  readonly id: string;
  readonly ujianId: string;
  readonly siswaId: string;
  readonly status: StatusCatatanUjian;
  readonly alasan: string | null;
  readonly dicatatOleh: string;
  readonly dicatatPada: string;
  readonly diperbaruiPada: string;
};

/** Status gabungan peserta untuk satu ujian/mapel. Dipakai tabel agar label tidak tertukar. */
export type StatusPeserta =
  | StatusCatatanUjian
  | "BELUM_ADA_NILAI"
  | "NILAI_BELUM_DIINPUT_FINAL"
  | "ADA_NILAI";

export const LABEL_STATUS_PESERTA: Readonly<Record<StatusPeserta, string>> = {
  ...LABEL_CATATAN_UJIAN,
  BELUM_ADA_NILAI: "Belum ada nilai",
  NILAI_BELUM_DIINPUT_FINAL: "Nilai belum final (draf)",
  ADA_NILAI: "Nilai sudah final",
};

export function statusPeserta(catatan: CatatanUjian | undefined, nilai: Nilai | undefined): StatusPeserta {
  if (catatan) return catatan.status;
  if (!nilai || nilai.nilaiAkhir === null) return "BELUM_ADA_NILAI";
  if (nilai.status !== "FINAL") return "NILAI_BELUM_DIINPUT_FINAL";
  return "ADA_NILAI";
}

const TRANSISI: Readonly<Record<StatusCatatanUjian, readonly StatusCatatanUjian[]>> = {
  BELUM_DIVERIFIKASI: ["TIDAK_IKUT"],
  TIDAK_IKUT: ["SUSULAN_DIJADWALKAN"],
  SUSULAN_DIJADWALKAN: ["SUSULAN_SELESAI", "TIDAK_IKUT"],
  SUSULAN_SELESAI: [],
};

export function bolehUbahCatatan(dari: StatusCatatanUjian, ke: StatusCatatanUjian): boolean {
  return TRANSISI[dari].includes(ke);
}

export function rapikanAlasan(alasan: unknown): string | null {
  if (typeof alasan !== "string") return null;
  const t = alasan.trim().replace(/\s+/g, " ");
  return t ? t.slice(0, 300) : null;
}
