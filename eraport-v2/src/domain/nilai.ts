/**
 * Ambang ketuntasan per mapel per periode dan status ketuntasan.
 * Satu-satunya sumber perhitungan "di bawah kriteria" untuk dasbor, tabel, laporan, dan ekspor.
 *
 * eRapor PHP lama memakai satu angka `sekolah.kkm_kktp` untuk semua mapel. Itu TIDAK dipakai lagi:
 * mapel tanpa ambang resmi berstatus AMBANG_BELUM_DITETAPKAN, bukan dibandingkan ke angka global.
 */

export type Istilah = "KKM" | "KKTP";
export type StatusNilai = "DRAF" | "FINAL";

export type Ambang = {
  readonly periodeId: string;
  readonly mapelId: string;
  readonly istilah: Istilah;
  readonly nilai: number;
  readonly sumber: string;
};

export type Nilai = {
  readonly periodeId: string;
  readonly siswaId: string;
  readonly mapelId: string;
  readonly nilaiAkhir: number | null;
  readonly status: StatusNilai;
  readonly diperbaruiOleh: string;
  readonly diperbaruiPada: string;
};

export type StatusKetuntasan =
  | "TUNTAS"
  | "DI_BAWAH"
  | "BELUM_ADA_NILAI"
  | "NILAI_BELUM_FINAL"
  | "AMBANG_BELUM_DITETAPKAN";

export const LABEL_KETUNTASAN: Readonly<Record<StatusKetuntasan, string>> = {
  TUNTAS: "Tuntas",
  DI_BAWAH: "Di bawah kriteria",
  BELUM_ADA_NILAI: "Belum ada nilai",
  NILAI_BELUM_FINAL: "Nilai belum final",
  AMBANG_BELUM_DITETAPKAN: "Ambang belum ditetapkan",
};

export function nilaiSah(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100;
}

/** Nilai disimpan 2 desimal (decimal(5,2) seperti data lama). */
export function bulatkan2(n: number): number {
  return Math.round(n * 100) / 100;
}

// Nilai final tersimpan dalam dua desimal. Bulatkan rerata sekali, seperti klasemen.
export function rataRataNilai(daftar: readonly number[]): number | null {
  if (!daftar.length) return null;
  const jumlahSen = daftar.reduce((total, nilai) => total + Math.round(nilai * 100), 0);
  return Math.round(jumlahSen / daftar.length) / 100;
}

export function statusKetuntasan(nilai: Nilai | undefined, ambang: Ambang | undefined): StatusKetuntasan {
  if (!ambang || !nilaiSah(ambang.nilai)) return "AMBANG_BELUM_DITETAPKAN";
  if (!nilai || nilai.nilaiAkhir === null) return "BELUM_ADA_NILAI";
  if (nilai.status !== "FINAL") return "NILAI_BELUM_FINAL";
  if (!nilaiSah(nilai.nilaiAkhir)) return "BELUM_ADA_NILAI";
  return bulatkan2(nilai.nilaiAkhir) < bulatkan2(ambang.nilai) ? "DI_BAWAH" : "TUNTAS";
}

export function kunciNilai(siswaId: string, mapelId: string): string {
  return `${siswaId}::${mapelId}`;
}

export type Kelengkapan = { readonly total: number; readonly final: number; readonly draf: number; readonly kosong: number };

/** Kelengkapan nilai satu kelas x mapel terhadap siswa aktif kelas itu. */
export function hitungKelengkapan(siswaIds: readonly string[], mapelId: string, nilai: ReadonlyMap<string, Nilai>): Kelengkapan {
  let final = 0;
  let draf = 0;
  for (const sid of siswaIds) {
    const n = nilai.get(kunciNilai(sid, mapelId));
    if (!n || n.nilaiAkhir === null) continue;
    if (n.status === "FINAL") final++;
    else draf++;
  }
  return { total: siswaIds.length, final, draf, kosong: siswaIds.length - final - draf };
}

export function persen(bagian: number, total: number): number {
  return total === 0 ? 0 : Math.round((bagian / total) * 100);
}
