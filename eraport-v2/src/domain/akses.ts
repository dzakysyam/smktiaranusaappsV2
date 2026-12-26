/**
 * Peran dan izin eRapor. Sumber role: Humanis Insight
 * (backend/src/domain/identity/role.ts dan module-access-matrix.ts).
 *
 * Matriks Humanis per 20 Des 2026: modul ERAPORT untuk GURU, BK, dan KEPALA_SEKOLAH
 * (akses monitoring Kepala Sekolah disetujui parsial dari CR-003).
 * Halaman Admin dan Siswa tetap dibangun, tetapi login mereka ditolak
 * sampai CR-003 penuh disetujui (ERAPORT_CR003_DISETUJUI=1 dan matriks Humanis diubah).
 *
 * "Wali kelas" bukan role Humanis. Wali kelas = GURU yang ditugaskan ke kelas pada periode aktif
 * (tabel penugasan wali di database eRapor). Tidak ada role baru.
 */

export const PERAN = ["KEPALA_SEKOLAH", "ADMIN_IT", "BK", "GURU", "SISWA"] as const;
export type Peran = (typeof PERAN)[number];

/** Sama dengan MODULE_ACCESS_MATRIX[*] yang memuat 'ERAPORT' di Humanis (CR-003 diperbarui 22 Des 2026). */
export const PERAN_MATRIKS_HUMANIS: readonly Peran[] = ["GURU", "BK", "KEPALA_SEKOLAH", "ADMIN_IT"];
/** Menunggu persetujuan penuh CR-003 untuk akses siswa. */
export const PERAN_MENUNGGU_CR003: readonly Peran[] = ["SISWA"];

export const LABEL_PERAN: Readonly<Record<Peran, string>> = {
  KEPALA_SEKOLAH: "Kepala Sekolah",
  ADMIN_IT: "Admin IT",
  BK: "Bimbingan dan Konseling",
  GURU: "Guru",
  SISWA: "Siswa",
};

export function peranBolehMasuk(peran: Peran, cr003Disetujui: boolean): boolean {
  if (PERAN_MATRIKS_HUMANIS.includes(peran)) return true;
  return cr003Disetujui && PERAN_MENUNGGU_CR003.includes(peran);
}

/**
 * Klaim `roles` dari IdP Humanis (mapAccountToOidcRoles): role kanonis + alias (`principal`, `tu_staff`).
 * Bila akun punya beberapa role, dipilih yang paling luas cakupannya untuk eRapor.
 */
export function petakanPeranOidc(roles: unknown): Peran | null {
  if (!Array.isArray(roles)) return null;
  const set = new Set(roles.filter((r): r is string => typeof r === "string").map((r) => r.trim().toUpperCase()));
  if (set.has("KEPALA_SEKOLAH") || set.has("PRINCIPAL")) return "KEPALA_SEKOLAH";
  if (set.has("ADMIN_IT")) return "ADMIN_IT";
  if (set.has("GURU")) return "GURU";
  if (set.has("BK")) return "BK";
  if (set.has("SISWA")) return "SISWA";
  return null;
}

export type PenugasanMengajar = { readonly mapelId: string; readonly kelasId: string };

export type Aktor = {
  readonly sub: string;
  readonly nama: string;
  readonly peran: Peran;
  /** Guru eRapor yang cocok dengan NIP/identifier Humanis. */
  readonly guruId: string | null;
  readonly mengajar: readonly PenugasanMengajar[];
  readonly kelasWali: readonly string[];
  /** Siswa eRapor yang cocok dengan klaim studentId (NIS). Tidak pernah dicocokkan lewat nama. */
  readonly siswaId: string | null;
};

export type Izin =
  | "dasbor"
  | "kelengkapan:lihat"
  | "bawah_ambang:lihat"
  | "ujian:lihat"
  | "ujian:catat"
  | "tindak_lanjut:lihat"
  | "tindak_lanjut:buat"
  | "nilai:input"
  | "rapor:ajukan"
  | "rapor:tinjau"
  | "klasemen:lihat"
  | "kalender:lihat"
  | "kalender:kelola"
  | "ambang:atur"
  | "nilai_saya:lihat"
  | "feedback:lihat"
  | "feedback:kirim"
  | "feedback:kelola"
  | "notifikasi:lihat"
  | "leger:lihat"
  | "rapor:cetak"
  | "kelas:lihat"
  | "kelas:kelola"
  | "penugasan:kelola";

export function adalahWali(a: Aktor): boolean {
  return a.peran === "GURU" && a.kelasWali.length > 0;
}

export function punyaIzin(a: Aktor, izin: Izin): boolean {
  switch (izin) {
    case "dasbor":
    case "kalender:lihat":
      return true;
    case "kelengkapan:lihat":
      return a.peran === "ADMIN_IT" || a.peran === "KEPALA_SEKOLAH" || a.peran === "GURU";
    case "bawah_ambang:lihat":
    case "ujian:lihat":
    case "tindak_lanjut:lihat":
      return a.peran !== "SISWA";
    case "ujian:catat":
      return a.peran === "ADMIN_IT" || (a.peran === "GURU" && a.mengajar.length > 0);
    case "tindak_lanjut:buat":
      return a.peran === "ADMIN_IT" || (a.peran === "GURU" && (a.mengajar.length > 0 || a.kelasWali.length > 0));
    case "nilai:input":
      return a.peran === "GURU" && a.mengajar.length > 0;
    case "rapor:ajukan":
      return adalahWali(a);
    case "rapor:tinjau":
      return a.peran === "KEPALA_SEKOLAH" || a.peran === "ADMIN_IT";
    case "klasemen:lihat":
      return a.peran === "ADMIN_IT" || a.peran === "KEPALA_SEKOLAH" || adalahWali(a) || (a.peran === "SISWA" && a.siswaId !== null);
    case "ambang:atur":
      return a.peran === "ADMIN_IT";
    case "nilai_saya:lihat":
      return a.peran === "SISWA" && a.siswaId !== null;
    case "feedback:lihat":
    case "feedback:kirim":
      return a.peran === "KEPALA_SEKOLAH" || a.peran === "ADMIN_IT" || a.peran === "GURU";
    case "feedback:kelola":
      return a.peran === "KEPALA_SEKOLAH" || a.peran === "ADMIN_IT";
    case "notifikasi:lihat":
      return true;
    case "leger:lihat":
      return a.peran === "ADMIN_IT" || a.peran === "KEPALA_SEKOLAH" || adalahWali(a);
    case "rapor:cetak":
      return a.peran === "ADMIN_IT" || a.peran === "KEPALA_SEKOLAH" || adalahWali(a) || (a.peran === "SISWA" && a.siswaId !== null);
    case "kelas:lihat":
      return a.peran !== "SISWA";
    case "kelas:kelola":
    case "kalender:kelola":
      return a.peran === "ADMIN_IT" || a.peran === "KEPALA_SEKOLAH" || a.peran === "GURU";
    case "penugasan:kelola":
      return a.peran === "ADMIN_IT" || a.peran === "KEPALA_SEKOLAH";
  }
}

/** Cakupan data nilai/siswa: null = seluruh sekolah. */
export type Cakupan = { readonly semua: true } | { readonly semua: false; readonly kelasIds: ReadonlySet<string>; readonly pasangan: ReadonlySet<string> };

export function kunciPasangan(mapelId: string, kelasId: string): string {
  return `${mapelId}::${kelasId}`;
}

/**
 * - ADMIN, KEPALA_SEKOLAH, BK: seluruh sekolah (BK baca saja).
 * - GURU: pasangan mapel x kelas yang diampu + seluruh mapel di kelas binaan (wali).
 * - SISWA: tidak memakai cakupan ini (hanya data milik sendiri).
 */
export function cakupanAktor(a: Aktor): Cakupan {
  if (a.peran === "ADMIN_IT" || a.peran === "KEPALA_SEKOLAH" || a.peran === "BK") return { semua: true };
  const kelasIds = new Set<string>(a.kelasWali);
  const pasangan = new Set<string>();
  for (const m of a.mengajar) pasangan.add(kunciPasangan(m.mapelId, m.kelasId));
  return { semua: false, kelasIds, pasangan };
}

export function dalamCakupan(c: Cakupan, mapelId: string, kelasId: string): boolean {
  if (c.semua) return true;
  return c.kelasIds.has(kelasId) || c.pasangan.has(kunciPasangan(mapelId, kelasId));
}
