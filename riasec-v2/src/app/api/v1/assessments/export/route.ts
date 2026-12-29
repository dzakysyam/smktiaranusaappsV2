import ExcelJS from "exceljs";
import { NextRequest, NextResponse } from "next/server";
import { getBkDashboardData } from "@/lib/repository";
import {
  DEFAULT_PERIOD_LABEL,
  escapeCsvCell,
  RIASEC_META,
  type RiasecCode,
} from "@/lib/riasec-instrument";
import { requireApiPermission } from "@/lib/session";

export const dynamic = "force-dynamic";

const CODES: readonly RiasecCode[] = ["R", "I", "A", "S", "E", "C"];

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B5146" } };
  row.alignment = { vertical: "middle", horizontal: "left" };
  row.height = 24;
}

function autoFitColumns(ws: ExcelJS.Worksheet, minWidth = 10, maxWidth = 42) {
  ws.columns.forEach((col) => {
    let max = minWidth;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const val = cell.value === null || cell.value === undefined ? "" : String(cell.value);
      if (val.length + 3 > max) max = val.length + 3;
    });
    col.width = Math.min(maxWidth, max);
  });
}

function safeFilePart(s: string): string {
  return s.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "riasec";
}

export async function GET(request: NextRequest) {
  const auth = await requireApiPermission("bk:export");
  if (!auth.ok) return auth.response;

  const format = (request.nextUrl.searchParams.get("format")?.trim().toLowerCase() || "xlsx") as "xlsx" | "csv";
  if (format !== "xlsx" && format !== "csv") {
    return NextResponse.json({ error: "Format ekspor harus xlsx atau csv." }, { status: 400 });
  }

  const periodLabel =
    request.nextUrl.searchParams.get("period")?.trim() ||
    request.nextUrl.searchParams.get("periode")?.trim() ||
    DEFAULT_PERIOD_LABEL;
  const kelas = request.nextUrl.searchParams.get("kelas")?.trim() || "";
  const typeFilter = (request.nextUrl.searchParams.get("type")?.trim().toUpperCase() || "ALL");

  try {
    const data = await getBkDashboardData({ periodLabel, kelas });
    const rows =
      typeFilter !== "ALL" && (CODES as readonly string[]).includes(typeFilter)
        ? data.assessments.filter((a) => a.dominant === typeFilter)
        : data.assessments;

    const suffix = `${safeFilePart(data.periodLabel)}${kelas ? `-${safeFilePart(kelas)}` : ""}`;

    if (format === "csv") {
      const headers = [
        "Periode",
        "NIS",
        "Nama Siswa",
        "Kelas",
        "JK",
        "Kode Holland",
        "Tipe Dominan",
        "R",
        "I",
        "A",
        "S",
        "E",
        "C",
        "Bakat Utama",
        "Tanggal",
      ];
      const csvRows = rows.map((r) => [
        r.periodLabel,
        r.nis,
        r.nama,
        r.kelas,
        r.jenisKelamin,
        r.hollandCode,
        RIASEC_META[r.dominant].name,
        r.riasecScores.R,
        r.riasecScores.I,
        r.riasecScores.A,
        r.riasecScores.S,
        r.riasecScores.E,
        r.riasecScores.C,
        r.topTalents.join(" | "),
        new Date(r.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }),
      ]);
      const csv = [headers, ...csvRows]
        .map((line) => line.map((cell) => escapeCsvCell(cell)).join(","))
        .join("\r\n");

      return new NextResponse(`\uFEFF${csv}\r\n`, {
        status: 200,
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="riasec-${suffix}.csv"`,
          "cache-control": "no-store",
        },
      });
    }

    // XLSX Export
    const wb = new ExcelJS.Workbook();
    wb.creator = "RIASEC SMK Tiara Nusa One";
    wb.created = new Date();

    // Sheet 1: Hasil Asesmen
    const ws = wb.addWorksheet("Hasil Asesmen", { views: [{ state: "frozen", ySplit: 1 }] });
    const headerRow = ws.addRow([
      "Periode",
      "NIS",
      "Nama Siswa",
      "Kelas",
      "JK",
      "Kode Holland",
      "Tipe Dominan",
      "R",
      "I",
      "A",
      "S",
      "E",
      "C",
      "Bakat Utama",
      "Tanggal",
    ]);
    styleHeaderRow(headerRow);
    ws.getColumn(2).numFmt = "@";

    rows.forEach((r, idx) => {
      const row = ws.addRow([
        r.periodLabel,
        String(r.nis),
        r.nama,
        r.kelas,
        r.jenisKelamin,
        r.hollandCode,
        RIASEC_META[r.dominant].name,
        r.riasecScores.R,
        r.riasecScores.I,
        r.riasecScores.A,
        r.riasecScores.S,
        r.riasecScores.E,
        r.riasecScores.C,
        r.topTalents.join(" | "),
        new Date(r.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }),
      ]);
      row.getCell(2).numFmt = "@";
      if (idx % 2 === 1) {
        row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F6F1" } };
      }
    });
    autoFitColumns(ws);

    // Sheet 2: Rekap Per Kelas
    const wsKelas = wb.addWorksheet("Rekap Per Kelas", { views: [{ state: "frozen", ySplit: 1 }] });
    styleHeaderRow(
      wsKelas.addRow(["Kelas", "Total Siswa", "Sudah Asesmen", "Belum Asesmen", "Persen Sudah (%)", "Persen Belum (%)"]),
    );
    for (const c of data.classProgress) {
      wsKelas.addRow([c.kelas, c.totalSiswa, c.sudahAsesmen, c.belumAsesmen, c.persenSudah, c.persenBelum]);
    }
    const totalRow = wsKelas.addRow([
      "TOTAL",
      data.totalSiswa,
      data.sudahAsesmen,
      data.belumAsesmen,
      data.participationPct,
      data.totalSiswa > 0 ? Math.round((data.belumAsesmen / data.totalSiswa) * 1000) / 10 : 0,
    ]);
    totalRow.font = { bold: true };
    totalRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7F2EF" } };
    autoFitColumns(wsKelas);

    // Sheet 3: Distribusi RIASEC
    const wsDist = wb.addWorksheet("Distribusi RIASEC", { views: [{ state: "frozen", ySplit: 1 }] });
    styleHeaderRow(wsDist.addRow(["Kode", "Tipe Kepribadian", "Jumlah Siswa", "Persentase (%)"]));
    const totalAssessed = Math.max(1, data.assessments.length);
    for (const code of CODES) {
      const n = data.typeCounts[code] ?? 0;
      const pct = data.assessments.length > 0 ? Math.round((n / totalAssessed) * 1000) / 10 : 0;
      wsDist.addRow([code, RIASEC_META[code].name, n, pct]);
    }
    autoFitColumns(wsDist);

    const arrBuf = await wb.xlsx.writeBuffer();
    return new NextResponse(new Uint8Array(arrBuf), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="riasec-${suffix}.xlsx"`,
        "cache-control": "no-store",
      },
    });
  } catch (err) {
    console.error("[riasec] gagal ekspor asesmen:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Gagal mengekspor data asesmen." }, { status: 503 });
  }
}
