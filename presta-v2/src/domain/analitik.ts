import type { CatatanPresensi } from "./presensi";
import { hitungRentang, tingkatKehadiran, type Hitungan, type SiswaRekap } from "./rekap";
import { awalMinggu, hariDariTanggal, jamKeMenit, jamWib, NAMA_HARI } from "./waktu";

/**
 * Analitik kehadiran. Semua angka diturunkan dari peta catatan dan hari efektif yang sama dengan laporan,
 * jadi total di halaman Analitik selalu cocok dengan halaman Laporan untuk rentang yang sama.
 */

type Peta = Map<string, CatatanPresensi>;
const kunci = (siswaId: string, tanggal: string) => `${siswaId}|${tanggal}`;

export type SiswaTerlambat = {
  readonly siswaId: string;
  readonly kali: number;
  readonly totalMenit: number;
  readonly rataMenit: number;
  readonly terakhir: string;
};

/** Siswa yang paling sering terlambat; seri diurutkan dari total menit terbanyak. */
export function siswaSeringTerlambat(siswa: readonly SiswaRekap[], hari: readonly string[], peta: Peta, batas = 10): SiswaTerlambat[] {
  const out: SiswaTerlambat[] = [];
  for (const s of siswa) {
    let kali = 0;
    let menit = 0;
    let terakhir = "";
    for (const t of hari) {
      const c = peta.get(kunci(s.id, t));
      if (c?.status === "HADIR" && c.terlambat) {
        kali += 1;
        menit += c.menitTerlambat;
        if (t > terakhir) terakhir = t;
      }
    }
    if (kali > 0) out.push({ siswaId: s.id, kali, totalMenit: menit, rataMenit: Math.round(menit / kali), terakhir });
  }
  return out.sort((a, b) => b.kali - a.kali || b.totalMenit - a.totalMenit || a.siswaId.localeCompare(b.siswaId)).slice(0, batas);
}

export type PolaHari = {
  readonly hari: number;
  readonly nama: string;
  readonly jumlahHari: number;
  readonly hitungan: Hitungan;
  readonly tingkat: number | null;
  /** Persen siswa hadir yang terlambat, satu desimal. */
  readonly persenTerlambat: number | null;
};

/** Kehadiran dan keterlambatan per hari dalam minggu (Senin = 1). Hanya hari yang muncul di rentang. */
export function polaPerHari(siswa: readonly SiswaRekap[], hari: readonly string[], peta: Peta): PolaHari[] {
  const kelompok = new Map<number, string[]>();
  for (const t of hari) {
    const h = hariDariTanggal(t);
    kelompok.set(h, [...(kelompok.get(h) ?? []), t]);
  }
  return [...kelompok.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([h, daftar]) => {
      const hit = hitungRentang(siswa, daftar, peta);
      return {
        hari: h,
        nama: NAMA_HARI[h] ?? String(h),
        jumlahHari: daftar.length,
        hitungan: hit,
        tingkat: tingkatKehadiran(hit),
        persenTerlambat: hit.hadir ? Math.round((hit.terlambat / hit.hadir) * 1000) / 10 : null,
      };
    });
}

export type KeranjangJam = { readonly mulai: string; readonly jumlah: number; readonly terlambat: number };

/**
 * Sebaran jam kedatangan (pindai masuk) per 10 menit. Kedatangan sebelum `dari` digabung ke keranjang pertama,
 * setelah `sampai` ke keranjang terakhir, supaya grafik tidak memanjang karena satu dua catatan ekstrem.
 */
export function sebaranJamMasuk(catatan: Iterable<CatatanPresensi>, dari = "06:00", sampai = "08:00", lebar = 10): KeranjangJam[] {
  const awal = jamKeMenit(dari);
  const akhir = jamKeMenit(sampai);
  const n = Math.max(1, Math.ceil((akhir - awal) / lebar));
  const isi = Array.from({ length: n }, (_, i) => ({ mulai: awal + i * lebar, jumlah: 0, terlambat: 0 }));
  for (const c of catatan) {
    if (c.status !== "HADIR" || !c.jamMasuk) continue;
    const jam = jamWib(c.jamMasuk);
    if (!jam) continue;
    const m = jamKeMenit(jam);
    const i = Math.min(n - 1, Math.max(0, Math.floor((m - awal) / lebar)));
    isi[i]!.jumlah += 1;
    if (c.terlambat) isi[i]!.terlambat += 1;
  }
  return isi.map((k) => ({ mulai: `${String(Math.floor(k.mulai / 60)).padStart(2, "0")}:${String(k.mulai % 60).padStart(2, "0")}`, jumlah: k.jumlah, terlambat: k.terlambat }));
}

export type TitikMinggu = { readonly minggu: string; readonly jumlahHari: number; readonly tingkat: number | null; readonly persenTerlambat: number | null; readonly tanpaKeterangan: number };

export function trenMingguan(siswa: readonly SiswaRekap[], hari: readonly string[], peta: Peta): TitikMinggu[] {
  const kelompok = new Map<string, string[]>();
  for (const t of hari) {
    const m = awalMinggu(t);
    kelompok.set(m, [...(kelompok.get(m) ?? []), t]);
  }
  return [...kelompok.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([minggu, daftar]) => {
      const h = hitungRentang(siswa, daftar, peta);
      return {
        minggu,
        jumlahHari: daftar.length,
        tingkat: tingkatKehadiran(h),
        persenTerlambat: h.hadir ? Math.round((h.terlambat / h.hadir) * 1000) / 10 : null,
        tanpaKeterangan: h.tanpaKeterangan,
      };
    });
}

export type SiswaPerhatian = { readonly siswaId: string; readonly hitungan: Hitungan; readonly tingkat: number | null; readonly alasan: string[] };

/**
 * Siswa yang perlu ditindaklanjuti wali kelas atau BK. Ambang bawaan: TK 3 kali atau lebih, terlambat 5 kali atau lebih,
 * atau tingkat kehadiran di bawah 85%. Ambang ini usulan dan bisa diubah sekolah lewat parameter.
 */
export function siswaPerluPerhatian(
  siswa: readonly SiswaRekap[],
  hari: readonly string[],
  peta: Peta,
  ambang = { tanpaKeterangan: 3, terlambat: 5, tingkat: 85 },
  batas = 20,
): SiswaPerhatian[] {
  const out: SiswaPerhatian[] = [];
  for (const s of siswa) {
    const h = hitungRentang([s], hari, peta);
    const t = tingkatKehadiran(h);
    const alasan: string[] = [];
    if (h.tanpaKeterangan >= ambang.tanpaKeterangan) alasan.push(`${h.tanpaKeterangan}× tanpa keterangan`);
    if (h.terlambat >= ambang.terlambat) alasan.push(`${h.terlambat}× terlambat`);
    if (t !== null && t < ambang.tingkat) alasan.push(`kehadiran ${String(t).replace(".", ",")}%`);
    if (alasan.length) out.push({ siswaId: s.id, hitungan: h, tingkat: t, alasan });
  }
  return out
    .sort((a, b) => (a.tingkat ?? 101) - (b.tingkat ?? 101) || b.hitungan.tanpaKeterangan - a.hitungan.tanpaKeterangan)
    .slice(0, batas);
}

export type PeringkatKelas = { readonly kelasId: string; readonly hitungan: Hitungan; readonly tingkat: number | null; readonly persenTerlambat: number | null };

export function peringkatKelas(perKelas: ReadonlyMap<string, Hitungan>): PeringkatKelas[] {
  return [...perKelas.entries()]
    .map(([kelasId, h]) => ({
      kelasId,
      hitungan: h,
      tingkat: tingkatKehadiran(h),
      persenTerlambat: h.hadir ? Math.round((h.terlambat / h.hadir) * 1000) / 10 : null,
    }))
    .sort((a, b) => (b.tingkat ?? -1) - (a.tingkat ?? -1) || a.kelasId.localeCompare(b.kelasId));
}

/** Selisih poin persentase terhadap rentang pembanding (null bila salah satu belum ada data). */
export function selisih(sekarang: number | null, sebelum: number | null): number | null {
  if (sekarang === null || sebelum === null) return null;
  return Math.round((sekarang - sebelum) * 10) / 10;
}

