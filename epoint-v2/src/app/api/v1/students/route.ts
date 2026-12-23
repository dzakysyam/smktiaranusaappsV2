import { NextRequest, NextResponse } from "next/server";
import { listClasses, listStudents } from "@/lib/repository";
import { prisma } from "@/lib/prisma";
import { dispatchOutboxAndAudit, enqueueStudentSyncOutboxTx } from "@/lib/student-sync";
import { isSameOriginRequest, requireApiPermission } from "@/lib/session";
import { createStudentSchema, studentFilterSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await requireApiPermission("epoint.student.read");
  if (!auth.ok) return auth.response;

  const parsed = studentFilterSchema.safeParse({
    q: request.nextUrl.searchParams.get("q") ?? "",
    jurusan: request.nextUrl.searchParams.get("jurusan") ?? "",
    kelasId: request.nextUrl.searchParams.get("kelasId") ?? 0,
    status: request.nextUrl.searchParams.get("status") ?? "AKTIF",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parameter pencarian siswa tidak valid.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const [students, classes] = await Promise.all([
    listStudents(parsed.data),
    listClasses(),
  ]);

  return NextResponse.json({ students, classes });
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  }
  const auth = await requireApiPermission("epoint.student.manage");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = createStudentSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const iss of parsed.error.issues) {
      const k = String(iss.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = iss.message;
    }
    return NextResponse.json(
      { error: "Periksa kembali kolom yang ditandai.", fieldErrors },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const dupNis = await prisma.siswa.findUnique({ where: { nis: input.nis } });
  if (dupNis) {
    return NextResponse.json(
      { error: `NIS ${input.nis} sudah terdaftar.`, fieldErrors: { nis: `NIS ${input.nis} sudah digunakan.` } },
      { status: 409 },
    );
  }
  if (input.nisn) {
    const dupNisn = await prisma.siswa.findFirst({ where: { nisn: input.nisn } });
    if (dupNisn) {
      return NextResponse.json(
        { error: `NISN ${input.nisn} sudah terdaftar.`, fieldErrors: { nisn: `NISN ${input.nisn} sudah digunakan.` } },
        { status: 409 },
      );
    }
  }

  const { created, kelas, batchId } = await prisma.$transaction(async (tx) => {
    const k = await tx.kelas.upsert({
      where: { namaKelas: input.namaKelas },
      update: {},
      create: { namaKelas: input.namaKelas, jurusan: input.jurusan },
    });

    const c = await tx.siswa.create({
      data: {
        nis: input.nis,
        nisn: input.nisn || null,
        nama: input.nama,
        kelasId: k.id,
        jenisKelamin: input.jenisKelamin,
        status: input.status,
        tahunLulus: input.tahunLulus || null,
      },
      include: { kelas: true },
    });

    await tx.auditLog.create({
      data: {
        actorSub: auth.session.sub,
        actorNama: auth.session.name,
        actorRole: auth.session.role,
        action: "STUDENT_CREATE",
        targetType: "SISWA",
        targetId: String(c.id),
        detail: { nis: c.nis, kelas: k.namaKelas, status: c.status },
      },
    });

    const bId = await enqueueStudentSyncOutboxTx(
      tx,
      [
        {
          studentId: String(c.id),
          nis: c.nis,
          nisn: c.nisn,
          nama: c.nama,
          namaKelas: k.namaKelas,
          jurusan: k.jurusan,
          jenisKelamin: c.jenisKelamin,
          status: c.status,
          tahunLulus: c.tahunLulus,
        },
      ],
      auth.session,
    );

    return { created: c, kelas: k, batchId: bId };
  });

  const sync = await dispatchOutboxAndAudit(auth.session, 1, batchId);

  return NextResponse.json(
    {
      student: {
        id: created.id,
        nis: created.nis,
        nisn: created.nisn,
        nama: created.nama,
        kelasId: created.kelasId,
        namaKelas: kelas.namaKelas,
        jurusan: kelas.jurusan,
        jenisKelamin: created.jenisKelamin,
        status: created.status,
        tahunLulus: created.tahunLulus,
      },
      sync,
    },
    { status: 201 },
  );
}
