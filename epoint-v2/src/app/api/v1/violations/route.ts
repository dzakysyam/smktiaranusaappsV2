import { NextRequest, NextResponse } from "next/server";
import { createViolations, listRecentViolations } from "@/lib/repository";
import { isSameOriginRequest, requireApiPermission } from "@/lib/session";
import { createViolationSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireApiPermission("epoint.read");
  if (!auth.ok) return auth.response;

  const items = await listRecentViolations(15);
  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Origin permintaan ditolak." }, { status: 403 });
  }

  const auth = await requireApiPermission("epoint.points.create");
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const parsed = createViolationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data pelanggaran belum lengkap atau tidak valid.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const result = await createViolations(parsed.data, auth.session);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "SISWA_TIDAK_VALID") {
      return NextResponse.json({ error: "Siswa tidak ditemukan atau nonaktif." }, { status: 404 });
    }
    if (code === "KATEGORI_TIDAK_VALID") {
      return NextResponse.json({ error: "Kategori pelanggaran tidak valid." }, { status: 400 });
    }
    return NextResponse.json({ error: "Gagal menyimpan data pelanggaran." }, { status: 500 });
  }
}
