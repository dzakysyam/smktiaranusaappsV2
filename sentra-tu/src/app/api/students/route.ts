import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guard } from "@/lib/request";
import { toPublicStudent } from "@/lib/public-dto";
import { createStudent, searchStudents } from "@/lib/students";
import { studentStore } from "@/lib/prisma-student-store";
import { DomainError } from "@/lib/workflow";

const createSchema = z
  .object({
    nis: z.string().min(4).max(24),
    nisn: z.string().max(20).optional().nullable(),
    nama: z.string().min(2).max(120),
    jenisKelamin: z.enum(["L", "P"]),
    angkatan: z.number().int().min(2015).max(2040),
    jurusan: z.enum(["TJKT", "MPLB"]),
    tingkat: z.union([z.literal(10), z.literal(11), z.literal(12)]),
    rombel: z.string().min(1).max(40),
    kontakWali: z.string().max(40).optional().nullable(),
    studentRef: z.string().max(100).optional().nullable(),
  })
  .strict();

export async function GET(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    const sp = req.nextUrl.searchParams;
    const angkatanRaw = sp.get("angkatan");
    const tingkatRaw = sp.get("tingkat");
    const rows = await searchStudents(studentStore, user, {
      q: sp.get("q") ?? undefined,
      angkatan: angkatanRaw ? Number(angkatanRaw) : undefined,
      tingkat: tingkatRaw ? Number(tingkatRaw) : undefined,
      jurusan: sp.get("jurusan") ?? undefined,
      status: sp.get("status") ?? undefined,
    });
    return rows.map(toPublicStudent);
  });
}

export async function POST(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) {
      throw new DomainError(400, parsed.error.issues[0]?.message || "Data murid tidak valid");
    }
    return toPublicStudent(await createStudent(studentStore, user, parsed.data));
  });
}
