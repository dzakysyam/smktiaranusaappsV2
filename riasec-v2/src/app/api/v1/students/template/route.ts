import ExcelJS from "exceljs";
import { NextRequest, NextResponse } from "next/server";
import { escapeCsvCell } from "@/lib/riasec-instrument";
import { requireApiPermission } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireApiPermission("bk:master");
  if (!auth.ok) return auth.response;

  const format = (request.nextUrl.searchParams.get("format")?.trim().toLowerCase() || "xlsx") as "xlsx" | "csv";
  if (format !== "xlsx" && format !== "csv") {
    return NextResponse.json({ error: "Format template harus xlsx atau csv." }, { status: 400 });
  }

  if (format === "csv") {
    const lines = [
      ["NIS", "Nama Lengkap", "Kelas", "Jenis Kelamin (L/P)", "Status (AKTIF/NONAKTIF)"],
      ["2627.10.001", "Ahmad Fauzi", "X TJKT 1", "L", "AKTIF"],
      ["2627.10.002", "Siti Rahmawati", "X MPLB 1", "P", "AKTIF"],
    ]
      .map((row) => row.map((c) => escapeCsvCell(c)).join(","))
      .join("\r\n");

    return new NextResponse(`\uFEFF${lines}\r\n`, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="template-master-siswa-riasec.csv"',
        "cache-control": "no-store",
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "RIASEC SMK Tiara Nusa One";
  wb.created = new Date();

  const ws = wb.addWorksheet("Master_Siswa", { views: [{ state: "frozen", ySplit: 1 }] });
  const hRow = ws.addRow(["NIS", "Nama Lengkap", "Kelas", "Jenis Kelamin (L/P)", "Status (AKTIF/NONAKTIF)"]);
  hRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  hRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B5146" } };
  hRow.height = 24;

  ws.columns = [
    { width: 20 },
    { width: 32 },
    { width: 16 },
    { width: 22 },
    { width: 24 },
  ];
  ws.getColumn(1).numFmt = "@";

  const ex1 = ws.addRow(["2627.10.001", "Ahmad Fauzi", "X TJKT 1", "L", "AKTIF"]);
  const ex2 = ws.addRow(["2627.10.002", "Siti Rahmawati", "X MPLB 1", "P", "AKTIF"]);
  ex1.getCell(1).numFmt = "@";
  ex2.getCell(1).numFmt = "@";

  const wsGuide = wb.addWorksheet("Panduan");
  const gTitle = wsGuide.addRow(["Panduan Impor Massal Master Siswa — Portal RIASEC SMK Tiara Nusa One"]);
  gTitle.font = { bold: true, size: 13, color: { argb: "FF0B5146" } };
  wsGuide.addRow([]);
  const gHead = wsGuide.addRow(["Kolom", "Wajib?", "Format & Keterangan"]);
  gHead.font = { bold: true, color: { argb: "FFFFFFFF" } };
  gHead.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D7347" } };
  wsGuide.addRow(["NIS", "Wajib", "Nomor Induk Siswa sebagai teks (2–40 karakter, contoh: 2627.10.001). Jika NIS sudah ada, data siswa diperbarui."]);
  wsGuide.addRow(["Nama Lengkap", "Wajib", "Nama lengkap siswa (2–120 karakter)."]);
  wsGuide.addRow(["Kelas", "Wajib", "Nama rombel/kelas (contoh: X TJKT 1, XI MPLB 2)."]);
  wsGuide.addRow(["Jenis Kelamin (L/P)", "Wajib", "Isi L (Laki-laki) atau P (Perempuan)."]);
  wsGuide.addRow(["Status (AKTIF/NONAKTIF)", "Opsional", "Default AKTIF jika dikosongkan. Isi NONAKTIF jika siswa keluar/lulus."]);
  wsGuide.addRow([]);
  wsGuide.addRow(["Catatan", "", "Ganti atau hapus 2 baris contoh pada sheet Master_Siswa sebelum mengunggah. Maksimal 2.000 siswa per impor."]);
  wsGuide.columns = [{ width: 26 }, { width: 12 }, { width: 78 }];

  const arrBuf = await wb.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(arrBuf), {
    status: 200,
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": 'attachment; filename="template-master-siswa-riasec.xlsx"',
      "cache-control": "no-store",
    },
  });
}
