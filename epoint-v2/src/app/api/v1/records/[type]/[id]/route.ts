import { NextRequest, NextResponse } from "next/server";
import { deleteHistoryRecord } from "@/lib/repository";
import { isSameOriginRequest, requireApiPermission } from "@/lib/session";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ type: string; id: string }> },
) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Origin permintaan ditolak." }, { status: 403 });
  }

  const auth = await requireApiPermission("epoint.points.delete");
  if (!auth.ok) return auth.response;

  const { type, id } = await context.params;
  if (type !== "pelanggaran" && type !== "prestasi") {
    return NextResponse.json({ error: "Jenis riwayat tidak valid." }, { status: 400 });
  }

  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: "ID catatan tidak valid." }, { status: 400 });
  }

  const siswaId = await deleteHistoryRecord(type, numericId, auth.session);
  if (siswaId === null) {
    return NextResponse.json({ error: "Catatan riwayat tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, siswaId });
}
