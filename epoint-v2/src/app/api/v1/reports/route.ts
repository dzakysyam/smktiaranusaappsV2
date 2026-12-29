import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { SKOR_AWAL, sanitizeCsvCell } from "@/domain/points";
import { listClasses, listStudents } from "@/lib/repository";
import { requireApiPermission } from "@/lib/session";
import { neutralizeSpreadsheetCell, reportFilterSchema } from "@/lib/validation";

const NAVY_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF173B63" },
};
const HEADER_FONT: Partial<ExcelJS.Font> = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };

function autoFitColumns(ws: ExcelJS.Worksheet, skipRows = 4) {
  ws.columns.forEach((col) => {
    let max = 12;
    col.eachCell?.({ includeEmpty: false }, (cell, rowNum) => {
      if (rowNum <= skipRows) return;
      const len = String(cell.value ?? "").length;
      if (len > max) max = len;
    });
    col.width = Math.min(max + 4, 38);
  });
}

function formatWibNow(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).formatToParts(new Date());
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${g("day")}-${g("month")}-${g("year")} ${g("hour")}:${g("minute")} WIB`;
}

export async function GET(request: NextRequest) {
  const exportFmt = request.nextUrl.searchParams.get("export")?.toLowerCase() ?? "";
  const isCsvExport = exportFmt === "csv";
  const isXlsxExport = exportFmt === "xlsx";
  const auth = await requireApiPermission(
    isCsvExport || isXlsxExport ? "epoint.reports.export" : "epoint.reports.read",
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

  if (isXlsxExport) {
    const wb = new ExcelJS.Workbook();
    wb.creator = auth.session.name;
    wb.created = new Date();
    const printedAt = formatWibNow();
    const kelasLabel =
      parsed.data.kelasId > 0
        ? classes.find((c) => c.id === parsed.data.kelasId)?.namaKelas ?? `Kelas #${parsed.data.kelasId}`
        : "Semua Kelas";
    const filterSummary = `Jurusan: ${parsed.data.jurusan || "Semua"} | Kelas: ${kelasLabel} | Urutan: ${
      parsed.data.urut === "tertinggi" ? "Skor Tertinggi" : "Skor Terendah"
    }`;

    // Sheet 1: Ringkasan
    const wsSummary = wb.addWorksheet("Ringkasan");
    wsSummary.addRow(["SMK Tiara Nusa One — Laporan Rekapitulasi E-Point"]);
    wsSummary.addRow([filterSummary]);
    wsSummary.addRow([`Dicetak oleh: ${auth.session.name} (${auth.session.role}) | Waktu cetak: ${printedAt}`]);
    wsSummary.addRow([]);
    wsSummary.getRow(1).font = { bold: true, size: 14 };
    wsSummary.getRow(2).font = { italic: true, size: 10.5 };

    const totalPelanggaran = students.reduce((sum, s) => sum + s.jumlahPelanggaran, 0);
    const totalPoinPelanggaran = students.reduce((sum, s) => sum + s.totalPelanggaran, 0);
    const totalPrestasi = students.reduce((sum, s) => sum + s.jumlahPrestasi, 0);
    const totalPoinPrestasi = students.reduce((sum, s) => sum + s.totalPrestasi, 0);
    const perluPembinaan = students.filter((s) => s.jumlahPelanggaran > 0 || s.skor < SKOR_AWAL).length;
    const avgSkor =
      students.length > 0
        ? Math.round((students.reduce((sum, s) => sum + s.skor, 0) / students.length) * 10) / 10
        : 0;

    const sumHeader = wsSummary.addRow(["Indikator Rekap", "Nilai"]);
    sumHeader.eachCell((cell) => {
      cell.fill = NAVY_FILL;
      cell.font = HEADER_FONT;
      cell.alignment = { vertical: "middle" };
    });
    sumHeader.height = 24;

    wsSummary.addRow(["Total Siswa Tercakup", students.length]);
    wsSummary.addRow(["Rata-rata Skor Akhir", avgSkor]);
    wsSummary.addRow(["Total Catatan Pelanggaran", totalPelanggaran]);
    wsSummary.addRow(["Total Poin Pelanggaran", -totalPoinPelanggaran]);
    wsSummary.addRow(["Total Catatan Prestasi", totalPrestasi]);
    wsSummary.addRow(["Total Poin Prestasi", totalPoinPrestasi]);
    wsSummary.addRow(["Siswa Perlu Pembinaan (Skor < 100 / Ada Pelanggaran)", perluPembinaan]);

    wsSummary.addRow([]);
    const predHeader = wsSummary.addRow(["Predikat", "Jumlah Siswa"]);
    predHeader.eachCell((cell) => {
      cell.fill = NAVY_FILL;
      cell.font = HEADER_FONT;
      cell.alignment = { vertical: "middle" };
    });
    predHeader.height = 22;

    const predikatOrder = ["Sangat Baik", "Baik", "Cukup", "Perlu Pembinaan"];
    for (const label of predikatOrder) {
      wsSummary.addRow([label, students.filter((s) => s.predikat.label === label).length]);
    }
    autoFitColumns(wsSummary, 3);

    // Sheet 2: Detail Rekap Siswa
    const wsDetail = wb.addWorksheet("Rekap Siswa");
    wsDetail.addRow(["SMK Tiara Nusa One — Rincian Skor Poin Siswa"]);
    wsDetail.addRow([filterSummary]);
    wsDetail.addRow([`Dicetak oleh: ${auth.session.name} | ${printedAt}`]);
    wsDetail.addRow([]);
    wsDetail.getRow(1).font = { bold: true, size: 13 };

    const headerRowIdx = 5;
    const detailHeader = wsDetail.addRow([
      "No",
      "NIS",
      "NISN",
      "Nama Lengkap",
      "Jurusan",
      "Kelas",
      "Jml Pelanggaran",
      "Poin Pelanggaran",
      "Jml Prestasi",
      "Poin Prestasi",
      "Skor Akhir",
      "Predikat",
    ]);
    detailHeader.eachCell((cell) => {
      cell.fill = NAVY_FILL;
      cell.font = HEADER_FONT;
      cell.alignment = { vertical: "middle", wrapText: true };
    });
    detailHeader.height = 24;
    wsDetail.views = [{ state: "frozen", ySplit: headerRowIdx, xSplit: 1 }];
    wsDetail.autoFilter = {
      from: { row: headerRowIdx, column: 1 },
      to: { row: headerRowIdx, column: 12 },
    };

    students.forEach((s, idx) => {
      wsDetail.addRow([
        idx + 1,
        neutralizeSpreadsheetCell(s.nis),
        neutralizeSpreadsheetCell(s.nisn || "-"),
        neutralizeSpreadsheetCell(s.nama),
        s.jurusan,
        neutralizeSpreadsheetCell(s.namaKelas),
        s.jumlahPelanggaran,
        s.totalPelanggaran,
        s.jumlahPrestasi,
        s.totalPrestasi,
        s.skor,
        s.predikat.label,
      ]);
    });
    autoFitColumns(wsDetail, 4);

    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const dateTag = new Date().toISOString().slice(0, 10);
    const filename = `laporan_rekap_epoint_${parsed.data.jurusan || "semua"}_${dateTag}.xlsx`;
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="${filename}"`,
        "cache-control": "no-store",
      },
    });
  }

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
        "cache-control": "no-store",
      },
    });
  }

  return NextResponse.json({ students, classes });
}
