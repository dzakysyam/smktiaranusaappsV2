import { NextRequest, NextResponse } from "next/server";
import { listClasses, listStudents } from "@/lib/repository";
import { requireApiPermission } from "@/lib/session";
import { studentFilterSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await requireApiPermission("epoint.student.read");
  if (!auth.ok) return auth.response;

  const parsed = studentFilterSchema.safeParse({
    q: request.nextUrl.searchParams.get("q") ?? "",
    jurusan: request.nextUrl.searchParams.get("jurusan") ?? "",
    kelasId: request.nextUrl.searchParams.get("kelasId") ?? 0,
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
