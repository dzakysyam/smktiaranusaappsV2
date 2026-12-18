import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/rbac";
import { findAssessmentById } from "@/lib/repository";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi diperlukan." }, { status: 401 });
  }
  const { id } = await context.params;
  const record = await findAssessmentById(id);
  if (!record) {
    return NextResponse.json({ error: "Data asesmen tidak ditemukan." }, { status: 404 });
  }
  if (!hasPermission(session.role, "bk:detail")) {
    const ownNis = session.nis || session.username || "";
    if (!ownNis || record.nis !== ownNis) {
      return NextResponse.json(
        { error: "Rincian jawaban individu hanya dapat diakses oleh Guru BK berwenang." },
        { status: 403 },
      );
    }
  }
  return NextResponse.json({ data: { record } }, { headers: { "cache-control": "no-store" } });
}
