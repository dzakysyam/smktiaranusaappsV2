/**
 * Hak akses PRESTA.
 *
 * Identitas datang dari SSO Humanis Insight (peran KEPALA_SEKOLAH, ADMIN, BK, GURU, SISWA).
 * Tugas operasional PRESTA (guru piket, wali kelas, sekretaris kelas, admin Presta) diatur di
 * PRESTA sendiri oleh Admin, karena Humanis tidak punya peran tersebut.
 */
export type PeranHumanis = "KEPALA_SEKOLAH" | "ADMIN_IT" | "BK" | "GURU" | "TATA_USAHA" | "SISWA";

export type Aktor = {
  readonly sub: string;
  readonly username: string;
  readonly nama: string;
  readonly peranHumanis: readonly string[];
  readonly admin: boolean;
  readonly kepalaSekolah: boolean;
  readonly bk: boolean;
  readonly guru: boolean;
  readonly piket: boolean;
  readonly waliKelasIds: readonly string[];
  readonly sekretarisKelasId: string | null;
  /** Data siswa PRESTA milik akun ini (akun SISWA yang NIS-nya cocok). Hanya untuk halaman Kehadiran saya. */
  readonly siswaSayaId: string | null;
};

export type TugasPresta = {
  readonly admin: boolean;
  readonly piket: boolean;
  readonly waliKelasIds: readonly string[];
  readonly sekretarisKelasId: string | null;
};

export const TUGAS_KOSONG: TugasPresta = { admin: false, piket: false, waliKelasIds: [], sekretarisKelasId: null };

export function normalisasiPeran(roles: unknown): string[] {
  if (!Array.isArray(roles)) return [];
  return [...new Set(roles.filter((r): r is string => typeof r === "string").map((r) => r.trim().toUpperCase()))];
}

export function bentukAktor(
  identitas: { sub: string; username: string; nama: string; peran: readonly string[]; siswaSayaId?: string | null },
  tugas: TugasPresta,
): Aktor {
  const peran = new Set(identitas.peran);
  const siswa = peran.has("SISWA");
  return {
    sub: identitas.sub,
    username: identitas.username,
    nama: identitas.nama,
    peranHumanis: [...peran],
    admin: !siswa && (peran.has("ADMIN_IT") || tugas.admin),
    kepalaSekolah: peran.has("KEPALA_SEKOLAH") || peran.has("PRINCIPAL"),
    bk: peran.has("BK"),
    guru: peran.has("GURU") || peran.has("BK") || peran.has("WALI_KELAS"),
    piket: !siswa && tugas.piket,
    waliKelasIds: siswa ? [] : tugas.waliKelasIds,
    sekretarisKelasId: siswa ? tugas.sekretarisKelasId : null,
    siswaSayaId: siswa ? (identitas.siswaSayaId ?? null) : null,
  };
}

/** Punya tugas atau peran staf di PRESTA (bukan sekadar siswa yang melihat kehadirannya sendiri). */
export function petugasPresta(a: Aktor): boolean {
  return a.admin || a.kepalaSekolah || a.bk || a.guru || a.piket || a.waliKelasIds.length > 0 || a.sekretarisKelasId !== null;
}

/** Apakah akun ini boleh membuka PRESTA sama sekali. */
export function bolehMasuk(a: Aktor): boolean {
  return petugasPresta(a) || a.siswaSayaId !== null;
}

export type Izin =
  | "lihat.ringkasan"
  | "pindai"
  | "catat.manual"
  | "finalisasi"
  | "koreksi"
  | "pengajuan.buat"
  | "pengajuan.verifikasi"
  | "siswa.kelola"
  | "kartu.kelola"
  | "kartu.cetak"
  | "laporan.unduh"
  | "analitik"
  | "kontak.kelola"
  | "pengaturan"
  | "saya";

export function punyaIzin(a: Aktor, izin: Izin): boolean {
  switch (izin) {
    case "lihat.ringkasan":
      return petugasPresta(a);
    case "saya":
      return a.siswaSayaId !== null;
    case "pindai":
    case "catat.manual":
    case "finalisasi":
    case "koreksi":
      return a.admin || a.kepalaSekolah || a.piket;
    case "pengajuan.buat":
      return a.admin || a.kepalaSekolah || a.piket || a.waliKelasIds.length > 0 || a.sekretarisKelasId !== null;
    case "pengajuan.verifikasi":
      return a.admin || a.kepalaSekolah || a.waliKelasIds.length > 0;
    case "siswa.kelola":
    case "kartu.kelola":
    case "pengaturan":
      return a.admin || a.kepalaSekolah;
    case "kartu.cetak":
      return a.admin || a.kepalaSekolah || a.waliKelasIds.length > 0;
    case "laporan.unduh":
    case "analitik":
      return a.admin || a.kepalaSekolah || a.bk || a.piket || a.waliKelasIds.length > 0;
    case "kontak.kelola":
      return a.admin || a.kepalaSekolah || a.waliKelasIds.length > 0;
  }
}

/**
 * Kelas yang boleh dilihat. null = semua kelas.
 * Wali kelas yang juga guru mapel tetap boleh melihat semua kelas (seperti PRESTA lama),
 * tetapi hanya bisa memverifikasi dan mengunduh laporan kelas binaannya.
 */
export function kelasTerlihat(a: Aktor): readonly string[] | null {
  if (a.admin || a.kepalaSekolah || a.bk || a.piket || a.guru) return null;
  if (a.sekretarisKelasId) return [a.sekretarisKelasId];
  return a.waliKelasIds;
}

export function bolehLihatKelas(a: Aktor, kelasId: string): boolean {
  const daftar = kelasTerlihat(a);
  return daftar === null || daftar.includes(kelasId);
}

/** Kelas yang boleh dibuatkan pengajuan izin/sakit oleh aktor ini. null = semua. */
export function kelasPengajuan(a: Aktor): readonly string[] | null {
  if (a.admin || a.kepalaSekolah || a.piket) return null;
  const out = [...a.waliKelasIds];
  if (a.sekretarisKelasId) out.push(a.sekretarisKelasId);
  return out;
}

/** Kelas yang pengajuannya boleh diverifikasi aktor ini. null = semua. */
export function kelasVerifikasi(a: Aktor): readonly string[] | null {
  if (a.admin || a.kepalaSekolah) return null;
  return a.waliKelasIds;
}

/** Kelas yang laporannya boleh diunduh. null = semua. */
export function kelasLaporan(a: Aktor): readonly string[] | null {
  if (a.admin || a.kepalaSekolah || a.bk || a.piket) return null;
  return a.waliKelasIds;
}

export function labelPeran(a: Aktor): string {
  if (a.admin) return "Admin Presta";
  if (a.kepalaSekolah) return "Kepala Sekolah";
  if (a.piket && a.waliKelasIds.length) return "Guru Piket & Wali Kelas";
  if (a.piket) return "Guru Piket";
  if (a.waliKelasIds.length) return "Guru & Wali Kelas";
  if (a.bk) return "Guru BK";
  if (a.sekretarisKelasId) return "Sekretaris Kelas";
  if (a.siswaSayaId) return "Siswa";
  return "Guru";
}
