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
});

export const reportFilterSchema = z.object({
  jurusan: z.enum(["", "MPLB", "TJKT"]).optional().default(""),
  kelasId: z.coerce.number().int().nonnegative().optional().default(0),
  urut: z.enum(["terendah", "tertinggi"]).optional().default("terendah"),
});

export type CreateViolationInput = z.infer<typeof createViolationSchema>;
export type CreateAchievementInput = z.infer<typeof createAchievementSchema>;
