export const SKOR_AWAL = 100;
export const BATAS_SANGAT_BAIK = 90;
export const BATAS_BAIK = 75;
export const BATAS_CUKUP = 50;

export type PredikatTone = "success" | "info" | "warning" | "danger";

export type PredikatInfo = {
  readonly label: "Sangat Baik" | "Baik" | "Cukup" | "Perlu Pembinaan";
  readonly tone: PredikatTone;
};

/**
 * Rumus resmi E-Point SMK Tiara Nusa One (sesuai config.php & laporan.php lama):
 * Skor Akhir = SKOR_AWAL (100) - Total Poin Pelanggaran + Total Poin Prestasi
 */
export function hitungSkorAkhir(totalPelanggaran: number, totalPrestasi: number): number {
  const pelanggaran = Math.max(0, Math.trunc(totalPelanggaran));
  const prestasi = Math.max(0, Math.trunc(totalPrestasi));
  return SKOR_AWAL - pelanggaran + prestasi;
}

/**
 * Penentuan predikat disiplin & prestasi berdasarkan ambang batas config.php lama.
 */
export function hitungPredikat(skor: number): PredikatInfo {
  if (skor >= BATAS_SANGAT_BAIK) {
    return { label: "Sangat Baik", tone: "success" };
  }
  if (skor >= BATAS_BAIK) {
    return { label: "Baik", tone: "info" };
  }
  if (skor >= BATAS_CUKUP) {
    return { label: "Cukup", tone: "warning" };
  }
  return { label: "Perlu Pembinaan", tone: "danger" };
}

/** Satu-satunya definisi skala predikat; dipakai perhitungan, beranda, dan pengaturan. */
export const SKALA_PREDIKAT = [
  { range: `${BATAS_SANGAT_BAIK}+`, label: "Sangat Baik", tone: "emerald", desc: "Kedisiplinan sangat terjaga dan aktif berprestasi." },
  { range: `${BATAS_BAIK} - ${BATAS_SANGAT_BAIK - 1}`, label: "Baik", tone: "gold", desc: "Kedisiplinan terjaga, cukup pembinaan rutin wali kelas." },
  { range: `${BATAS_CUKUP} - ${BATAS_BAIK - 1}`, label: "Cukup", tone: "amber", desc: "Pendampingan konseling terjadwal bersama Guru BK." },
  { range: `< ${BATAS_CUKUP}`, label: "Perlu Pembinaan", tone: "danger", desc: "Koordinasi langsung Kesiswaan, orang tua, dan pimpinan." },
] as const;

export type StudentSummaryInput = {
  readonly id: number;
  readonly nis: string;
  readonly nisn: string | null;
  readonly nama: string;
  readonly kelasId: number;
  readonly namaKelas: string;
  readonly jurusan: "MPLB" | "TJKT";
  readonly jenisKelamin?: "L" | "P";
  readonly status?: "AKTIF" | "NONAKTIF" | "LULUS" | "PINDAH" | "KELUAR";
  readonly tahunLulus?: string | null;
  readonly totalPelanggaran: number;
  readonly jumlahPelanggaran: number;
  readonly totalPrestasi: number;
  readonly jumlahPrestasi: number;
};

export type StudentComputedSummary = StudentSummaryInput & {
  readonly skor: number;
  readonly predikat: PredikatInfo;
};

export function enrichStudentSummary(input: StudentSummaryInput): StudentComputedSummary {
  const skor = hitungSkorAkhir(input.totalPelanggaran, input.totalPrestasi);
  return {
    ...input,
    skor,
    predikat: hitungPredikat(skor),
  };
}

export function sortStudentsByScore(
  items: readonly StudentComputedSummary[],
  order: "terendah" | "tertinggi",
): StudentComputedSummary[] {
  return [...items].sort((a, b) =>
    order === "tertinggi" ? b.skor - a.skor : a.skor - b.skor,
  );
}

/**
 * Sanitasi sel CSV untuk mencegah formula injection di aplikasi spreadsheet.
 */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
