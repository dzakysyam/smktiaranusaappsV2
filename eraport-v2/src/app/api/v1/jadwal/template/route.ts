import ExcelJS from "exceljs";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, galat, tanganiGalat } from "@/lib/api";
import { bangunCsv, gayaHeaderRow, workbookKeBytes } from "@/lib/spreadsheet";

export const dynamic = "force-dynamic";

const HEADER_XLSX = ["Kelas", "Hari", "Jam Mulai", "Jam Selesai", "Mata Pelajaran", "Guru", "Ruang"] as const;
const HEADER_CSV = ["kelas", "hari", "jam_mulai", "jam_selesai", "mata_pelajaran", "guru", "ruang"] as const;
const CONTOH_JADWAL = [
  ["X TJKT 1", "Senin", "07:00", "08:30", "Matematika", "Budi Santoso", "R.101"],
  ["X TJKT 1", "Senin", "08:30", "10:00", "Bahasa Indonesia", "Siti Aminah", "R.101"],
  ["X MPLB 1", "Selasa", "07:00", "08:30", "Dasar-Dasar MPLB", "Dewi Lestari", "Lab MPLB"],
] as const;

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  if (h.aktor.peran !== "GURU" && h.aktor.peran !== "KEPALA_SEKOLAH" && h.aktor.peran !== "ADMIN_IT") {
    return galat(403, "Hanya guru, kepala sekolah, atau admin yang dapat mengunduh templat jadwal.");
  }

  const format = (req.nextUrl.searchParams.get("format") ?? "xlsx").trim().toLowerCase();

  try {
    if (format === "csv") {
      const csv = bangunCsv(HEADER_CSV, CONTOH_JADWAL);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": 'attachment; filename="template-jadwal-pelajaran-smktn.csv"',
          "cache-control": "private, no-store",
        },
      });
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = "eRapor SMK Tiara Nusa One";
    wb.created = new Date();

    const ws = wb.addWorksheet("Jadwal_Pelajaran", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    ws.columns = [
      { header: HEADER_XLSX[0], key: "kelas", width: 16 },
      { header: HEADER_XLSX[1], key: "hari", width: 12 },
      { header: HEADER_XLSX[2], key: "mulai", width: 14 },
      { header: HEADER_XLSX[3], key: "selesai", width: 14 },
      { header: HEADER_XLSX[4], key: "mapel", width: 28 },
      { header: HEADER_XLSX[5], key: "guru", width: 24 },
      { header: HEADER_XLSX[6], key: "ruang", width: 14 },
    ];
    gayaHeaderRow(ws.getRow(1));
    ws.getColumn(3).numFmt = "@";
    ws.getColumn(4).numFmt = "@";

    for (const row of CONTOH_JADWAL) {
      const added = ws.addRow([...row]);
      added.getCell(3).numFmt = "@";
      added.getCell(4).numFmt = "@";
      added.eachCell((cell) => {
        cell.font = { name: "Calibri", size: 10 };
        cell.border = {
          top: { style: "thin", color: { argb: "FFE2E8F0" } },
          left: { style: "thin", color: { argb: "FFE2E8F0" } },
          bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
          right: { style: "thin", color: { argb: "FFE2E8F0" } },
        };
      });
    }

    const panduan = wb.addWorksheet("Panduan");
    panduan.columns = [
      { header: "Kolom", key: "kolom", width: 18 },
      { header: "Wajib", key: "wajib", width: 10 },
      { header: "Keterangan", key: "ket", width: 64 },
    ];
    gayaHeaderRow(panduan.getRow(1), "FF0F172A");
    const info = [
      ["Kelas", "Ya", "Nama kelas, contoh: X TJKT 1 atau XI MPLB 2."],
      ["Hari", "Ya", "Pilih salah satu: Senin, Selasa, Rabu, Kamis, Jumat, Sabtu."],
      ["Jam Mulai", "Ya", "Format 24 jam HH:MM, contoh: 07:00."],
      ["Jam Selesai", "Ya", "Format 24 jam HH:MM dan lebih besar dari Jam Mulai, contoh: 08:30."],
      ["Mata Pelajaran", "Ya", "Nama mata pelajaran, contoh: Matematika."],
      ["Guru", "Opsional", "Nama guru pengampu (jika kosong otomatis memakai nama akun pengunggah)."],
      ["Ruang", "Opsional", "Ruangan/Lab, contoh: R.101 atau Lab TKJ."],
    ];
    for (const r of info) {
      const row = panduan.addRow(r);
      row.eachCell((cell) => {
        cell.font = { name: "Calibri", size: 10 };
        cell.alignment = { vertical: "top", wrapText: true };
      });
    }

    const bytes = await workbookKeBytes(wb);
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": 'attachment; filename="template-jadwal-pelajaran-smktn.xlsx"',
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    return tanganiGalat(e);
  }
}
