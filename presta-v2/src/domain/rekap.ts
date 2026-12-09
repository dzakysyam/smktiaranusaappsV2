import type { CatatanPresensi, StatusKehadiran } from "./presensi";

/**
 * Rekap presensi. Satu fungsi dipakai bersama oleh dasbor, riwayat siswa, laporan, unduhan CSV,
 * dan ringkasan ke Humanis supaya angkanya selalu sama untuk filter yang sama.
 *
 * Rumus usulan (perlu dikonfirmasi sekolah sebelum jadi indikator resmi):
 *   Tingkat kehadiran = Hadir / (Hadir + Izin + Sakit + Tanpa Keterangan) x 100%
 * - Terlambat tetap dihitung Hadir dan ditampilkan terpisah.
 * - Hari libur dan hari tanpa jadwal tidak dihitung.
 * - Belum Presensi (hari yang belum difinalisasi) tidak masuk penyebut, ditampilkan terpisah.
 */
export type Hitungan = {
  total: number;
  hadir: number;
  terlambat: number;
  izin: number;
  sakit: number;
  tanpaKeterangan: number;
  belum: number;
};

export const HITUNGAN_KOSONG: Readonly<Hitungan> = Object.freeze({
  total: 0, hadir: 0, terlambat: 0, izin: 0, sakit: 0, tanpaKeterangan: 0, belum: 0,
});

export function hitunganBaru(): Hitungan {
  return { ...HITUNGAN_KOSONG };
}

export function tambahStatus(h: Hitungan, c: Pick<CatatanPresensi, "status" | "terlambat"> | null | undefined): void {
  h.total += 1;
  if (!c) {
    h.belum += 1;
    return;
  }
  const kunci: Record<StatusKehadiran, keyof Hitungan> = {
    HADIR: "hadir",
    IZIN: "izin",
    SAKIT: "sakit",
    TANPA_KETERANGAN: "tanpaKeterangan",
  };
  h[kunci[c.status]] += 1;
  if (c.status === "HADIR" && c.terlambat) h.terlambat += 1;
}

export function gabung(a: Hitungan, b: Hitungan): Hitungan {
  return {
    total: a.total + b.total,
    hadir: a.hadir + b.hadir,
    terlambat: a.terlambat + b.terlambat,
    izin: a.izin + b.izin,
    sakit: a.sakit + b.sakit,
    tanpaKeterangan: a.tanpaKeterangan + b.tanpaKeterangan,
    belum: a.belum + b.belum,
  };
}

/** Persen dengan satu angka desimal, atau null bila tidak ada sesi yang sudah berstatus. */
export function tingkatKehadiran(h: Hitungan): number | null {
  const penyebut = h.hadir + h.izin + h.sakit + h.tanpaKeterangan;
  if (penyebut === 0) return null;
  return Math.round((h.hadir / penyebut) * 1000) / 10;
}

export function formatPersen(nilai: number | null): string {
  if (nilai === null) return "Belum ada data";
  return `${String(nilai).replace(".", ",")}%`;
}

export type SiswaRekap = { readonly id: string; readonly kelasId: string | null };

function kunciCatatan(siswaId: string, tanggal: string) {
  return `${siswaId}|${tanggal}`;
}

export function petaCatatan(catatan: readonly CatatanPresensi[]): Map<string, CatatanPresensi> {
  const m = new Map<string, CatatanPresensi>();
  for (const c of catatan) m.set(kunciCatatan(c.siswaId, c.tanggal), c);
  return m;
}

/**
 * Hitungan untuk sekumpulan siswa pada sekumpulan hari efektif.
 * Siswa tanpa catatan pada hari efektif dihitung Belum Presensi.
 */
export function hitungRentang(
  siswa: readonly SiswaRekap[],
  hariEfektif: readonly string[],
  peta: Map<string, CatatanPresensi>,
): Hitungan {
  const h = hitunganBaru();
  for (const t of hariEfektif) {
    for (const s of siswa) tambahStatus(h, peta.get(kunciCatatan(s.id, t)));
  }
  return h;
}

export function hitungPerSiswa(
  siswa: readonly SiswaRekap[],
  hariEfektif: readonly string[],
  peta: Map<string, CatatanPresensi>,
): Map<string, Hitungan> {
  const out = new Map<string, Hitungan>();
  for (const s of siswa) out.set(s.id, hitungRentang([s], hariEfektif, peta));
  return out;
}

export function hitungPerKelas(
  siswa: readonly SiswaRekap[],
  hariEfektif: readonly string[],
  peta: Map<string, CatatanPresensi>,
): Map<string, Hitungan> {
  const kelompok = new Map<string, SiswaRekap[]>();
  for (const s of siswa) {
    const k = s.kelasId ?? "-";
    const arr = kelompok.get(k) ?? [];
    arr.push(s);
    kelompok.set(k, arr);
  }
  const out = new Map<string, Hitungan>();
  for (const [k, daftar] of kelompok) out.set(k, hitungRentang(daftar, hariEfektif, peta));
  return out;
}

export type TitikTren = { tanggal: string; hadir: number; terlambat: number; tidakHadir: number; belum: number; tingkat: number | null };

export function trenHarian(
  siswa: readonly SiswaRekap[],
  hariEfektif: readonly string[],
  peta: Map<string, CatatanPresensi>,
): TitikTren[] {
  return hariEfektif.map((t) => {
    const h = hitungRentang(siswa, [t], peta);
    return {
      tanggal: t,
      hadir: h.hadir,
      terlambat: h.terlambat,
      tidakHadir: h.izin + h.sakit + h.tanpaKeterangan,
      belum: h.belum,
      tingkat: tingkatKehadiran(h),
    };
  });
}
