import { NextRequest, NextResponse } from "next/server";
import { getStudentDetail } from "@/lib/repository";
import { prisma } from "@/lib/prisma";
import { dispatchOutboxAndAudit, enqueueStudentSyncOutboxTx } from "@/lib/student-sync";
import { isSameOriginRequest, requireApiPermission } from "@/lib/session";
import { deactivateStudentSchema, updateStudentSchema } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiPermission("epoint.student.read");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: "ID siswa tidak valid." }, { status: 400 });
  }

  const detail = await getStudentDetail(numericId);
  if (!detail) {
    return NextResponse.json({ error: "Siswa tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json(detail);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  }
  const auth = await requireApiPermission("epoint.student.manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: "ID siswa tidak valid." }, { status: 400 });
  }

  const existing = await prisma.siswa.findUnique({ where: { id: numericId }, include: { kelas: true } });
  if (!existing) {
    return NextResponse.json({ error: "Siswa tidak ditemukan." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = updateStudentSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const iss of parsed.error.issues) {
      const k = String(iss.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = iss.message;
    }
    return NextResponse.json({ error: "Periksa kembali kolom yang ditandai.", fieldErrors }, { status: 400 });
  }

  const input = parsed.data;
  if (input.nis && input.nis !== existing.nis) {
    const dupNis = await prisma.siswa.findFirst({ where: { nis: input.nis, NOT: { id: numericId } } });
    if (dupNis) {
      return NextResponse.json(
        { error: `NIS ${input.nis} sudah terdaftar.`, fieldErrors: { nis: `NIS ${input.nis} sudah digunakan siswa lain.` } },
        { status: 409 },
      );
    }
  }
  if (input.nisn) {
    const dupNisn = await prisma.siswa.findFirst({ where: { nisn: input.nisn, NOT: { id: numericId } } });
    if (dupNisn) {
      return NextResponse.json(
        { error: `NISN ${input.nisn} sudah terdaftar.`, fieldErrors: { nisn: `NISN ${input.nisn} sudah digunakan siswa lain.` } },
        { status: 409 },
      );
    }
  }

  const { updated, batchId } = await prisma.$transaction(async (tx) => {
    let nextKelas = existing.kelas;
    if (input.namaKelas && input.namaKelas !== existing.kelas.namaKelas) {
      nextKelas = await tx.kelas.upsert({
        where: { namaKelas: input.namaKelas },
        update: {},
        create: { namaKelas: input.namaKelas, jurusan: input.jurusan ?? existing.kelas.jurusan },
      });
    }

    const u = await tx.siswa.update({
      where: { id: numericId },
      data: {
        ...(input.nis !== undefined ? { nis: input.nis } : {}),
        ...(input.nisn !== undefined ? { nisn: input.nisn || null } : {}),
        ...(input.nama !== undefined ? { nama: input.nama } : {}),
        ...(input.jenisKelamin !== undefined ? { jenisKelamin: input.jenisKelamin } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.tahunLulus !== undefined ? { tahunLulus: input.tahunLulus || null } : {}),
        kelasId: nextKelas.id,
      },
      include: { kelas: true },
    });

    await tx.auditLog.create({
      data: {
        actorSub: auth.session.sub,
        actorNama: auth.session.name,
        actorRole: auth.session.role,
        action: "STUDENT_UPDATE",
        targetType: "SISWA",
        targetId: String(u.id),
        detail: { nis: u.nis, changedFields: Object.keys(input), status: u.status },
      },
    });

    const bId = await enqueueStudentSyncOutboxTx(
      tx,
      [
        {
          studentId: String(u.id),
          nis: u.nis,
          ...(input.nis && input.nis !== existing.nis ? { previousNis: existing.nis } : {}),
          nisn: u.nisn,
          nama: u.nama,
          namaKelas: u.kelas.namaKelas,
          jurusan: u.kelas.jurusan,
          jenisKelamin: u.jenisKelamin,
          status: u.status,
          tahunLulus: u.tahunLulus,
        },
      ],
      auth.session,
    );

    return { updated: u, batchId: bId };
  });

  const sync = await dispatchOutboxAndAudit(auth.session, 1, batchId);

  return NextResponse.json({
    student: {
      id: updated.id,
      nis: updated.nis,
      nisn: updated.nisn,
      nama: updated.nama,
      kelasId: updated.kelasId,
      namaKelas: updated.kelas.namaKelas,
      jurusan: updated.kelas.jurusan,
      jenisKelamin: updated.jenisKelamin,
      status: updated.status,
      tahunLulus: updated.tahunLulus,
    },
    sync,
  });
}

/**
 * DELETE menggunakan penonaktifan / arsip lunak agar histori pelanggaran, prestasi,
 * presensi, nilai, dan laporan tetap terjaga utuh.
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  }
  const auth = await requireApiPermission("epoint.student.manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: "ID siswa tidak valid." }, { status: 400 });
  }

  const existing = await prisma.siswa.findUnique({ where: { id: numericId }, include: { kelas: true } });
  if (!existing) {
    return NextResponse.json({ error: "Siswa tidak ditemukan." }, { status: 404 });
  }

  const rawBody = await request.json().catch(() => ({}));
  const parsed = deactivateStudentSchema.safeParse(rawBody);
  const nextStatus = parsed.success ? parsed.data.status : "NONAKTIF";
  const reason = parsed.success ? parsed.data.reason : "";

  const { updated, batchId } = await prisma.$transaction(async (tx) => {
    const u = await tx.siswa.update({
      where: { id: numericId },
      data: { status: nextStatus },
      include: { kelas: true },
    });

    await tx.auditLog.create({
      data: {
        actorSub: auth.session.sub,
        actorNama: auth.session.name,
        actorRole: auth.session.role,
        action: nextStatus === "AKTIF" ? "STUDENT_REACTIVATE" : "STUDENT_DEACTIVATE",
        targetType: "SISWA",
        targetId: String(u.id),
        detail: { nis: u.nis, fromStatus: existing.status, toStatus: nextStatus, reason: reason || null },
      },
    });

    const bId = await enqueueStudentSyncOutboxTx(
      tx,
      [
        {
          studentId: String(u.id),
          nis: u.nis,
          nisn: u.nisn,
          nama: u.nama,
          namaKelas: u.kelas.namaKelas,
          jurusan: u.kelas.jurusan,
          jenisKelamin: u.jenisKelamin,
          status: u.status,
          tahunLulus: u.tahunLulus,
        },
      ],
      auth.session,
    );

    return { updated: u, batchId: bId };
  });

  const sync = await dispatchOutboxAndAudit(auth.session, 1, batchId);

  return NextResponse.json({
    student: {
      id: updated.id,
      nis: updated.nis,
      status: updated.status,
    },
    sync,
  });
}
