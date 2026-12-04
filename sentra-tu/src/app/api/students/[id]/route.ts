import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guard } from "@/lib/request";
import { toPublicStudent } from "@/lib/public-dto";
import { deleteStudent, updateStudent } from "@/lib/students";
import { studentStore } from "@/lib/prisma-student-store";
import { DomainError } from "@/lib/workflow";

const patchSchema = z
  .object({
    nama: z.string().min(2).max(120).optional(),
    nisn: z.string().max(20).optional().nullable(),
    jenisKelamin: z.enum(["L", "P"]).optional(),
    angkatan: z.number().int().min(2015).max(2040).optional(),
    jurusan: z.enum(["TJKT", "MPLB"]).optional(),
    tingkat: z.union([z.literal(10), z.literal(11), z.literal(12)]).optional(),
    rombel: z.string().min(1).max(40).optional(),
    status: z.enum(["AKTIF", "LULUS", "KELUAR", "PINDAH"]).optional(),
    statusReason: z.string().max(200).optional().nullable(),
    kontakWali: z.string().max(40).optional().nullable(),
    studentRef: z.string().max(100).optional().nullable(),
  })
  .strict();

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return guard(req, async () => {
    const user = actor(req);
    const parsed = patchSchema.safeParse(await req.json());
    if (!parsed.success) {
      throw new DomainError(400, parsed.error.issues[0]?.message || "Perubahan murid tidak valid");
    }
    return toPublicStudent(await updateStudent(studentStore, user, (await ctx.params).id, parsed.data));
  });
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return guard(req, async () => {
    const user = actor(req);
    return deleteStudent(studentStore, user, (await ctx.params).id);
  });
}
