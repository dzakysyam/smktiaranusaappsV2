import { z } from "zod";

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

function isValidCalendarDate(dateStr: string): boolean {
  if (!isoDatePattern.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(dateStr);
}

export const createViolationSchema = z.object({
  siswaId: z.coerce.number().int().positive("Siswa wajib dipilih"),
  kategoriIds: z
    .array(z.coerce.number().int().positive())
    .min(1, "Pilih minimal satu jenis pelanggaran")
    .max(20, "Maksimal 20 jenis pelanggaran per pencatatan")
    .transform((ids) => Array.from(new Set(ids))),
  tanggal: z
    .string()
    .trim()
    .refine(isValidCalendarDate, "Format tanggal harus YYYY-MM-DD yang valid"),
  keterangan: z
    .string()
    .trim()
    .max(500, "Keterangan maksimal 500 karakter")
    .optional()
    .default(""),
});

export const createAchievementSchema = z.object({
  siswaId: z.coerce.number().int().positive("Siswa wajib dipilih"),
  kategoriId: z.coerce.number().int().positive("Kategori prestasi wajib dipilih"),
  tanggal: z
    .string()
    .trim()
    .refine(isValidCalendarDate, "Format tanggal harus YYYY-MM-DD yang valid"),
  keterangan: z
    .string()
    .trim()
    .max(500, "Keterangan maksimal 500 karakter")
    .optional()
    .default(""),
});

export const studentFilterSchema = z.object({
  q: z.string().trim().max(80).optional().default(""),
  jurusan: z.enum(["", "MPLB", "TJKT"]).optional().default(""),
  kelasId: z.coerce.number().int().nonnegative().optional().default(0),
  status: z.enum(["AKTIF", "NONAKTIF", "LULUS", "PINDAH", "KELUAR", "ALL"]).optional().default("AKTIF"),
});

export const reportFilterSchema = z.object({
  jurusan: z.enum(["", "MPLB", "TJKT"]).optional().default(""),
  kelasId: z.coerce.number().int().nonnegative().optional().default(0),
  urut: z.enum(["terendah", "tertinggi"]).optional().default("terendah"),
});

export const STATUS_SISWA_VALUES = ["AKTIF", "NONAKTIF", "LULUS", "PINDAH", "KELUAR"] as const;
export type StatusSiswaInput = (typeof STATUS_SISWA_VALUES)[number];

export function hasFormulaPrefix(value: string): boolean {
  return /^[=+\-@\t\r]/.test(value);
}

export function neutralizeSpreadsheetCell(value: unknown): string {
  const s = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\r\n;]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

const safeText = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `${label} minimal ${min} karakter.`)
    .max(max, `${label} maksimal ${max} karakter.`)
    .refine((v) => !hasFormulaPrefix(v), `${label} tidak boleh diawali karakter rumus (=, +, -, @).`);

export const createStudentSchema = z.object({
  nis: z
    .string()
    .trim()
    .min(3, "NIS minimal 3 karakter.")
    .max(30, "NIS maksimal 30 karakter.")
    .regex(/^[A-Za-z0-9._-]+$/, "NIS hanya boleh berisi huruf, angka, titik, strip, atau garis bawah."),
  nisn: z
    .string()
    .trim()
    .max(20, "NISN maksimal 20 karakter.")
    .optional()
    .default("")
    .refine((v) => v === "" || /^[0-9]{8,20}$/.test(v), "NISN harus berupa 8 sampai 20 digit angka."),
  nama: safeText("Nama lengkap", 2, 120),
  namaKelas: safeText("Nama kelas", 2, 40),
  jurusan: z.enum(["MPLB", "TJKT"], { message: "Jurusan wajib MPLB atau TJKT." }),
  jenisKelamin: z.enum(["L", "P"], { message: "Jenis kelamin wajib L atau P." }).default("L"),
  status: z.enum(STATUS_SISWA_VALUES).optional().default("AKTIF"),
  tahunLulus: z
    .string()
    .trim()
    .max(10)
    .optional()
    .default("")
    .refine((v) => v === "" || /^\d{4}$/.test(v), "Tahun lulus harus 4 digit angka."),
});

export const updateStudentSchema = createStudentSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  "Tidak ada perubahan data yang dikirim.",
);

export const deactivateStudentSchema = z.object({
  status: z.enum(["NONAKTIF", "PINDAH", "KELUAR", "LULUS", "AKTIF"]).optional().default("NONAKTIF"),
  reason: z.string().trim().max(250, "Alasan maksimal 250 karakter.").optional().default(""),
});

export type CreateViolationInput = z.infer<typeof createViolationSchema>;
export type CreateAchievementInput = z.infer<typeof createAchievementSchema>;
export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
