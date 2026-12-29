import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DEFAULT_PERIOD_LABEL } from "@/lib/riasec-instrument";
import {
  deleteMasterStudent,
  listMasterStudents,
  setMasterStudentStatus,
  upsertMasterStudent,
} from "@/lib/repository";
import { isSameOriginRequest, requireApiPermission } from "@/lib/session";

export const dynamic = "force-dynamic";

const StudentSchema = z.object({
  nis: z.string().trim().min(2, "NIS wajib diisi.").max(40),
  nama: z.string().trim().min(2, "Nama wajib diisi.").max(120),
  kelas: z.string().trim().min(2, "Kelas wajib diisi.").max(40),
  jenisKelamin: z.enum(["L", "P"]),
  periode: z.string().trim().min(4).max(32).optional(),
  status: z.enum(["AKTIF", "NONAKTIF"]).optional(),
});

const BulkSchema = z.object({
  items: z.array(StudentSchema).min(1).max(2000),
});

const PatchStatusSchema = z.object({
  nis: z.string().trim().min(2, "NIS wajib diisi.").max(40),
  status: z.enum(["AKTIF", "NONAKTIF"]),
  periode: z.string().trim().min(4).max(32).optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireApiPermission("bk:dashboard");
  if (!auth.ok) return auth.response;

  const periodLabel = request.nextUrl.searchParams.get("periode")?.trim() || DEFAULT_PERIOD_LABEL;
  const onlyActive = request.nextUrl.searchParams.get("onlyActive") === "1";
  try {
    const students = await listMasterStudents(periodLabel, { includeInactive: !onlyActive });
    return NextResponse.json({ data: { students } }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Data siswa belum dapat dibaca." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak cocok." }, { status: 403 });
  }
  const auth = await requireApiPermission("bk:master");
  if (!auth.ok) return auth.response;

  const raw = await request.json().catch(() => null);
  if (raw && typeof raw === "object" && "items" in raw) {
    const bulk = BulkSchema.safeParse(raw);
    if (!bulk.success) {
      return NextResponse.json(
        { error: bulk.error.issues[0]?.message ?? "Format impor tidak valid." },
        { status: 400 },
      );
    }
    try {
      const saved = [];
      for (const item of bulk.data.items) {
        saved.push(await upsertMasterStudent(item));
      }
      return NextResponse.json({ data: { count: saved.length, students: saved } }, { status: 201 });
    } catch (err) {
      console.error("[riasec] gagal impor siswa master:", err instanceof Error ? err.message : err);
      return NextResponse.json({ error: "Gagal menyimpan data siswa ke basis data." }, { status: 503 });
    }
  }

  const parsed = StudentSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data siswa tidak valid." },
      { status: 400 },
    );
  }
  try {
    const student = await upsertMasterStudent(parsed.data);
    return NextResponse.json({ data: { student } }, { status: 201 });
  } catch (err) {
    console.error("[riasec] gagal simpan siswa master:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Gagal menyimpan data siswa ke basis data." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak cocok." }, { status: 403 });
  }
  const auth = await requireApiPermission("bk:master");
  if (!auth.ok) return auth.response;

  const raw = await request.json().catch(() => null);
  const parsed = PatchStatusSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Payload perubahan status tidak valid." },
      { status: 400 },
    );
  }
  try {
    const student = await setMasterStudentStatus(
      parsed.data.nis,
      parsed.data.status,
      parsed.data.periode ?? DEFAULT_PERIOD_LABEL,
    );
    if (!student) {
      return NextResponse.json({ error: "Siswa dengan NIS tersebut tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ data: { student } }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("[riasec] gagal ubah status siswa:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Gagal memperbarui status siswa di basis data." }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak cocok." }, { status: 403 });
  }
  const auth = await requireApiPermission("bk:master");
  if (!auth.ok) return auth.response;

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Parameter id diperlukan." }, { status: 400 });
  }
  try {
    const deleted = await deleteMasterStudent(id);
    if (!deleted) {
      return NextResponse.json({ error: "Siswa tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[riasec] gagal hapus siswa master:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Gagal menghapus data siswa dari basis data." }, { status: 503 });
  }
}
