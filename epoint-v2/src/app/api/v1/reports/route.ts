import { NextRequest, NextResponse } from "next/server";
import { sanitizeCsvCell } from "@/domain/points";
import { listClasses, listStudents } from "@/lib/repository";
import { requireApiPermission } from "@/lib/session";
import { reportFilterSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const isCsvExport = request.nextUrl.searchParams.get("export")?.toLowerCase() === "csv";
  const auth = await requireApiPermission(
    isCsvExport ? "epoint.reports.export" : "epoint.reports.read",
  );
  if (!auth.ok) return auth.response;

  const parsed = reportFilterSchema.safeParse({
    jurusan: request.nextUrl.searchParams.get("jurusan") ?? "",
    kelasId: request.nextUrl.searchParams.get("kelasId") ?? 0,
    urut: request.nextUrl.searchParams.get("urut") ?? "terendah",
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Filter laporan tidak valid.", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const [students, classes] = await Promise.all([
    listStudents(parsed.data),
    listClasses(),
  ]);

  if (isCsvExport) {
    const header = [
      "NO",
      "NISN / NIS",
      "NAMA LENGKAP",
      "JURUSAN",
      "KELAS",
      "JML PELANGGARAN",
      "POIN PELANGGARAN",
      "JML PRESTASI",
      "POIN PRESTASI",
      "SKOR AKHIR",
      "PREDIKAT",
    ];
    const lines = [
      header.map((col) => sanitizeCsvCell(col)).join(","),
      ...students.map((s, idx) =>
        [
          idx + 1,
          s.nisn || s.nis,
          s.nama,
          s.jurusan,
          s.namaKelas,
          s.jumlahPelanggaran,
          s.totalPelanggaran,
          s.jumlahPrestasi,
          s.totalPrestasi,
          s.skor,
          s.predikat.label,
        ]
          .map((cell) => sanitizeCsvCell(cell))
          .join(","),
      ),
    ];

    const dateTag = new Date().toISOString().slice(0, 10);
    const filename = `laporan_rekap_epoint_${parsed.data.jurusan || "semua"}_${dateTag}.csv`;
    return new NextResponse(`\uFEFF${lines.join("\r\n")}`, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  return NextResponse.json({ students, classes });
}
