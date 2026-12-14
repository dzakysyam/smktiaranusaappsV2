import { jamKeMenit, menitKeJam, type WaktuSekolah } from "./waktu";

/**
 * Aturan presensi QR PRESTA.
 *
 * - Satu catatan per siswa per tanggal. Waktu masuk dan pulang disimpan terpisah.
 * - Pindai sesi Masuk tidak pernah mengisi waktu pulang, begitu juga sebaliknya.
 * - Terlambat adalah atribut dari Hadir, bukan status tersendiri.
 * - Sebelum guru piket memfinalisasi kelas, siswa tanpa catatan tampil sebagai Belum Presensi.
 *   Finalisasi mengubahnya menjadi Tanpa Keterangan.
 */
export const STATUS_KEHADIRAN = ["HADIR", "IZIN", "SAKIT", "TANPA_KETERANGAN"] as const;
export type StatusKehadiran = (typeof STATUS_KEHADIRAN)[number];
export type StatusTampil = StatusKehadiran | "BELUM_PRESENSI";
export type Sesi = "MASUK" | "PULANG";
export type SumberCatatan = "QR" | "MANUAL" | "PENGAJUAN" | "FINALISASI" | "KOREKSI" | "IMPOR";

export const LABEL_STATUS: Record<StatusTampil, string> = {
  HADIR: "Hadir",
  IZIN: "Izin",
  SAKIT: "Sakit",
  TANPA_KETERANGAN: "Tanpa Keterangan",
  BELUM_PRESENSI: "Belum Presensi",
};

export type Jadwal = {
  /** 1 = Senin ... 7 = Minggu. */
  readonly hari: number;
  readonly aktif: boolean;
  /** Pindai Masuk mulai diterima. */
  readonly masukMulai: string;
  /** Lewat jam ini, Hadir diberi atribut Terlambat. */
  readonly batasMasuk: string;
  /** Pindai Pulang mulai diterima. Sesi Masuk ditutup pada jam ini. */
  readonly pulangMulai: string;
  /** Pindai Pulang ditutup. */
  readonly pulangSelesai: string;
};

/** Jadwal bawaan; Senin-Jumat aktif, Sabtu dan Minggu tidak. Bisa diubah Admin di Pengaturan. */
export const JADWAL_BAWAAN: readonly Jadwal[] = [1, 2, 3, 4, 5, 6, 7].map((hari) => ({
  hari,
  aktif: hari <= 5,
  masukMulai: "06:00",
  batasMasuk: "07:00",
  pulangMulai: hari === 5 ? "11:30" : "14:00",
  pulangSelesai: "17:00",
}));

export function validasiJadwal(j: Jadwal): string | null {
  try {
    const a = jamKeMenit(j.masukMulai);
    const b = jamKeMenit(j.batasMasuk);
    const c = jamKeMenit(j.pulangMulai);
    const d = jamKeMenit(j.pulangSelesai);
    if (!(a <= b && b < c && c < d)) {
      return "Urutan jam harus: mulai masuk ≤ batas terlambat < mulai pulang < tutup pulang.";
    }
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Format jam tidak valid.";
  }
}

export type CatatanPresensi = {
  readonly siswaId: string;
  readonly tanggal: string;
  readonly status: StatusKehadiran;
  readonly terlambat: boolean;
  readonly menitTerlambat: number;
  readonly jamMasuk: string | null;
  readonly jamPulang: string | null;
  readonly sumberMasuk: SumberCatatan | null;
  readonly catatan: string | null;
};

export type KodeTolak =
  | "FORMAT_QR"
  | "QR_TIDAK_DIKENAL"
  | "QR_DICABUT"
  | "SISWA_TIDAK_AKTIF"
  | "HARI_LIBUR"
  | "TIDAK_ADA_JADWAL"
  | "BELUM_WAKTU_MASUK"
  | "SESI_MASUK_DITUTUP"
  | "BELUM_WAKTU_PULANG"
  | "SESI_PULANG_DITUTUP"
  | "BELUM_PRESENSI_MASUK";

export type KeputusanPindai =
  | { readonly kind: "CATAT_MASUK"; readonly terlambat: boolean; readonly menitTerlambat: number; readonly statusSebelum: StatusKehadiran | null }
  | { readonly kind: "CATAT_PULANG"; readonly tanpaMasuk: boolean }
  | { readonly kind: "SUDAH_TERCATAT"; readonly sesi: Sesi; readonly pada: string }
  | { readonly kind: "DITOLAK"; readonly kode: KodeTolak; readonly pesan: string };

export type KonteksPindai = {
  readonly sesi: Sesi;
  readonly waktu: WaktuSekolah;
  readonly jadwal: Jadwal | null;
  readonly libur: { readonly keterangan: string } | null;
  readonly siswaAktif: boolean;
  readonly kartuDicabut: boolean;
  readonly catatan: CatatanPresensi | null;
};

/** Keputusan murni (tanpa I/O) untuk satu pindai yang QR-nya sudah dikenali. */
export function putuskanPindai(k: KonteksPindai): KeputusanPindai {
  if (k.kartuDicabut) {
    return { kind: "DITOLAK", kode: "QR_DICABUT", pesan: "Kartu siswa tidak dikenali atau sudah nonaktif." };
  }
  if (!k.siswaAktif) {
    return { kind: "DITOLAK", kode: "SISWA_TIDAK_AKTIF", pesan: "Siswa tidak berstatus aktif, presensi tidak dicatat." };
  }
  if (k.libur) {
    return { kind: "DITOLAK", kode: "HARI_LIBUR", pesan: `Hari ini libur: ${k.libur.keterangan}.` };
  }
  if (!k.jadwal || !k.jadwal.aktif) {
    return { kind: "DITOLAK", kode: "TIDAK_ADA_JADWAL", pesan: "Tidak ada jadwal presensi hari ini." };
  }
  const now = k.waktu.menit;
  const masukMulai = jamKeMenit(k.jadwal.masukMulai);
  const batas = jamKeMenit(k.jadwal.batasMasuk);
  const pulangMulai = jamKeMenit(k.jadwal.pulangMulai);
  const pulangSelesai = jamKeMenit(k.jadwal.pulangSelesai);

  if (k.sesi === "MASUK") {
    if (k.catatan?.jamMasuk) {
      return { kind: "SUDAH_TERCATAT", sesi: "MASUK", pada: k.catatan.jamMasuk };
    }
    if (now < masukMulai) {
      return { kind: "DITOLAK", kode: "BELUM_WAKTU_MASUK", pesan: `Presensi masuk dibuka pukul ${k.jadwal.masukMulai} WIB.` };
    }
    if (now >= pulangMulai) {
      return {
        kind: "DITOLAK",
        kode: "SESI_MASUK_DITUTUP",
        pesan: `Sesi masuk sudah ditutup pukul ${k.jadwal.pulangMulai} WIB. Catat lewat pencatatan manual bila perlu.`,
      };
    }
    const terlambat = now > batas;
    return {
      kind: "CATAT_MASUK",
      terlambat,
      menitTerlambat: terlambat ? now - batas : 0,
      statusSebelum: k.catatan?.status ?? null,
    };
  }

  if (k.catatan?.jamPulang) {
    return { kind: "SUDAH_TERCATAT", sesi: "PULANG", pada: k.catatan.jamPulang };
  }
  if (now < pulangMulai) {
    return { kind: "DITOLAK", kode: "BELUM_WAKTU_PULANG", pesan: `Presensi pulang dibuka pukul ${k.jadwal.pulangMulai} WIB.` };
  }
  if (now > pulangSelesai) {
    return { kind: "DITOLAK", kode: "SESI_PULANG_DITUTUP", pesan: `Sesi pulang sudah ditutup pukul ${k.jadwal.pulangSelesai} WIB.` };
  }
  if (!k.catatan?.jamMasuk) {
    return { kind: "DITOLAK", kode: "BELUM_PRESENSI_MASUK", pesan: "Presensi masuk belum tercatat. Gunakan pencatatan manual petugas bila diperlukan." };
  }
  return { kind: "CATAT_PULANG", tanpaMasuk: false };
}

/** Terlambat untuk jam tertentu (dipakai pencatatan manual dengan jam yang diisi petugas). */
export function hitungTerlambat(jadwal: Jadwal, menit: number): { terlambat: boolean; menitTerlambat: number } {
  const batas = jamKeMenit(jadwal.batasMasuk);
  return menit > batas ? { terlambat: true, menitTerlambat: menit - batas } : { terlambat: false, menitTerlambat: 0 };
}

export function statusTampil(catatan: Pick<CatatanPresensi, "status"> | null | undefined): StatusTampil {
  return catatan ? catatan.status : "BELUM_PRESENSI";
}

export function labelTerlambat(menit: number): string {
  if (menit <= 0) return "Tepat waktu";
  if (menit < 60) return `Terlambat ${menit} menit`;
  return `Terlambat ${Math.floor(menit / 60)} jam ${menit % 60} menit`;
}

export { menitKeJam };
