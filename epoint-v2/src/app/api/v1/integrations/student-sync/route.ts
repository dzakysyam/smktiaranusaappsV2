import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  dispatchOutboxAndAudit,
  enqueueStudentSyncOutboxTx,
  getLastSyncStatus,
  replayStudentSyncOutbox,
} from "@/lib/student-sync";
import { isSameOriginRequest, requireApiPermission } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiPermission("epoint.student.read");
  if (!auth.ok) return auth.response;

  const sync = await getLastSyncStatus();
  return NextResponse.json({ sync }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  }
  const auth = await requireApiPermission("epoint.student.manage");
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as { fullSync?: boolean } | null;
  if (body?.fullSync === true) {
    const rows = await prisma.siswa.findMany({
      include: { kelas: true },
      orderBy: { id: "asc" },
    });
    const payloads = rows.map((s) => ({
      studentId: String(s.id),
      nis: s.nis,
      nisn: s.nisn,
      nama: s.nama,
      namaKelas: s.kelas.namaKelas,
      jurusan: s.kelas.jurusan,
      jenisKelamin: s.jenisKelamin,
      status: s.status,
      tahunLulus: s.tahunLulus,
    }));
    const batchId = await prisma.$transaction(async (tx) =>
      enqueueStudentSyncOutboxTx(tx, payloads, auth.session),
    );
    const sync = await dispatchOutboxAndAudit(auth.session, payloads.length, batchId);
    return NextResponse.json({ sync });
  }

  const sync = await replayStudentSyncOutbox(auth.session, { force: true });
  return NextResponse.json({ sync });
}
