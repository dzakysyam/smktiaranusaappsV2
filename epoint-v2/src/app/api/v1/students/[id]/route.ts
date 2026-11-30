import { NextRequest, NextResponse } from "next/server";
import { getStudentDetail } from "@/lib/repository";
import { requireApiPermission } from "@/lib/session";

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
