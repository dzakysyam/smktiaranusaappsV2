import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isSameOriginRequest, requireApiPermission } from "@/lib/session";
import {
  buildImportReportCsv,
  parseImportBuffer,
  validateImportFileMeta,
  validateImportMatrix,
  type ImportConflictPolicy,
} from "@/lib/student-import";
import { dispatchOutboxAndAudit, enqueueStudentSyncOutboxTx, type SyncStudentPayload } from "@/lib/student-sync";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  }
  const auth = await requireApiPermission("epoint.student.import");
  if (!auth.ok) return auth.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Permintaan unggah harus berupa multipart/form-data." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Pilih file CSV atau XLSX terlebih dahulu." }, { status: 400 });
  }

  const metaError = validateImportFileMeta({ name: file.name, type: file.type, size: file.size });
  if (metaError) {
    return NextResponse.json({ error: metaError }, { status: 400 });
  }

  const mode = String(form.get("mode") ?? "preview") === "commit" ? "commit" : "preview";
  const conflictPolicy: ImportConflictPolicy =
    String(form.get("conflictPolicy") ?? "skip") === "update" ? "update" : "skip";

  let matrix: string[][];
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    matrix = await parseImportBuffer(file.name, buffer);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membaca isi file impor." },
      { status: 400 },
    );
  }

  const existingRows = await prisma.siswa.findMany({ select: { id: true, nis: true } });
  const existingByNis = new Map(existingRows.map((r) => [r.nis.toLowerCase(), r.id]));
  const preview = validateImportMatrix(matrix, new Set(existingByNis.keys()));

  if (mode === "preview") {
    return NextResponse.json({
      mode: "preview",
      conflictPolicy,
      ...preview,
    });
  }

  let importedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  const syncedPayloads: SyncStudentPayload[] = [];
  const outcomes: { rowNumber: number; nis: string; outcome: string; reason: string }[] = [];
  const classCache = new Map<string, { id: number; namaKelas: string; jurusan: "MPLB" | "TJKT" }>();

  for (const row of preview.rows) {
    if (row.status === "invalid" || !row.normalized) {
      failedCount += 1;
      outcomes.push({
        rowNumber: row.rowNumber,
        nis: row.rawNis,
        outcome: "DITOLAK",
        reason: row.errors.join(" | "),
      });
      continue;
    }

    if (row.status === "duplicate_file") {
      skippedCount += 1;
      outcomes.push({
        rowNumber: row.rowNumber,
        nis: row.rawNis,
        outcome: "DILEWATI",
        reason: "Duplikat NIS di dalam file yang sama.",
      });
      continue;
    }

    const input = row.normalized;
    const isExisting = row.status === "duplicate_db";

    if (isExisting && conflictPolicy === "skip") {
      skippedCount += 1;
      outcomes.push({
        rowNumber: row.rowNumber,
        nis: input.nis,
        outcome: "DILEWATI",
        reason: "NIS sudah terdaftar (kebijakan lewati duplikat).",
      });
      continue;
    }

    try {
      let kelas = classCache.get(input.namaKelas);
      if (!kelas) {
        kelas = await prisma.kelas.upsert({
          where: { namaKelas: input.namaKelas },
          update: {},
          create: { namaKelas: input.namaKelas, jurusan: input.jurusan },
        });
        classCache.set(input.namaKelas, kelas);
      }

      if (isExisting) {
        const u = await prisma.siswa.update({
          where: { nis: input.nis },
          data: {
            nisn: input.nisn || null,
            nama: input.nama,
            kelasId: kelas.id,
            jenisKelamin: input.jenisKelamin,
            status: input.status,
            tahunLulus: input.tahunLulus || null,
          },
        });
        updatedCount += 1;
        outcomes.push({ rowNumber: row.rowNumber, nis: input.nis, outcome: "DIPERBARUI", reason: "Data diperbarui." });
        syncedPayloads.push({
          studentId: String(u.id),
          nis: input.nis,
          nisn: input.nisn || null,
          nama: input.nama,
          namaKelas: kelas.namaKelas,
          jurusan: kelas.jurusan,
          jenisKelamin: input.jenisKelamin,
          status: input.status,
          tahunLulus: input.tahunLulus || null,
        });
      } else {
        const c = await prisma.siswa.create({
          data: {
            nis: input.nis,
            nisn: input.nisn || null,
            nama: input.nama,
            kelasId: kelas.id,
            jenisKelamin: input.jenisKelamin,
            status: input.status,
            tahunLulus: input.tahunLulus || null,
          },
        });
        importedCount += 1;
        outcomes.push({ rowNumber: row.rowNumber, nis: input.nis, outcome: "DITAMBAHKAN", reason: "Berhasil disimpan." });
        syncedPayloads.push({
          studentId: String(c.id),
          nis: input.nis,
          nisn: input.nisn || null,
          nama: input.nama,
          namaKelas: kelas.namaKelas,
          jurusan: kelas.jurusan,
          jenisKelamin: input.jenisKelamin,
          status: input.status,
          tahunLulus: input.tahunLulus || null,
        });
      }
    } catch {
      failedCount += 1;
      outcomes.push({
        rowNumber: row.rowNumber,
        nis: input.nis,
        outcome: "GAGAL",
        reason: "Terjadi kendala saat menyimpan baris ke database.",
      });
    }
  }

  const batchId = await prisma.$transaction(async (tx) => {
    await tx.auditLog.create({
      data: {
        actorSub: auth.session.sub,
        actorNama: auth.session.name,
        actorRole: auth.session.role,
        action: "STUDENT_IMPORT",
        targetType: "SISWA_IMPORT",
        targetId: file.name.slice(0, 80),
        detail: { conflictPolicy, importedCount, updatedCount, skippedCount, failedCount },
      },
    });
    return enqueueStudentSyncOutboxTx(tx, syncedPayloads, auth.session);
  });

  const sync =
    syncedPayloads.length > 0
      ? await dispatchOutboxAndAudit(auth.session, syncedPayloads.length, batchId)
      : { syncedAt: new Date().toISOString(), totalStudents: 0, pendingCount: 0, failedCount: 0, portals: [] };
  const reportCsv = buildImportReportCsv(outcomes);

  return NextResponse.json({
    mode: "commit",
    conflictPolicy,
    total: preview.total,
    importedCount,
    updatedCount,
    skippedCount,
    failedCount,
    sync,
    reportCsv,
  });
}
