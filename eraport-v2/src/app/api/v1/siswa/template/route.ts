import ExcelJS from "exceljs";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { punyaIzin } from "@/domain/akses";
import { aktorDariRequest, galat, tanganiGalat } from "@/lib/api";
import { bangunCsv, gayaHeaderRow, workbookKeBytes } from "@/lib/spreadsheet";

export const dynamic = "force-dynamic";

const HEADER_SISWA = ["NIS", "Nama Lengkap", "Kelas", "Jurusan", "Status"] as const;
const CONTOH_SISWA = [
  ["24001", "Alya Rahmawati", "X TJKT 1", "TJKT", "AKTIF"],
  ["24002", "Bima Pratama", "X MPLB 1", "MPLB", "AKTIF"],
  ["24003", "Citra Wulandari", "XI DKV 1", "DKV", "AKTIF"],
] as const;

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  if (!punyaIzin(h.aktor, "kelas:kelola")) {
    return galat(403, "Anda tidak memiliki izin mengunduh templat impor siswa.");
  }

  const format = (req.nextUrl.searchParams.get("format") ?? "xlsx").trim().toLowerCase();

  try {
    if (format === "csv") {
      const csv = bangunCsv(HEADER_SISWA, CONTOH_SISWA);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": 'attachment; filename="template-impor-siswa-smktn.csv"',
          "cache-control": "private, no-store",
        },
      });
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = "eRapor SMK Tiara Nusa One";
    wb.created = new Date();

    const ws = wb.addWorksheet("Data_Siswa", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    ws.columns = [
      { header: "NIS", key: "nis", width: 18 },
      { header: "Nama Lengkap", key: "nama", width: 32 },
      { header: "Kelas", key: "kelas", width: 18 },
      { header: "Jurusan", key: "jurusan", width: 18 },
      { header: "Status", key: "status", width: 14 },
    ];
    gayaHeaderRow(ws.getRow(1));

    // Format kolom NIS sebagai teks (@) agar nol di depan tidak hilang di Excel
    ws.getColumn(1).numFmt = "@";

    for (const row of CONTOH_SISWA) {
      const added = ws.addRow([...row]);
      added.getCell(1).numFmt = "@";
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
      { header: "Kolom", key: "kolom", width: 20 },
      { header: "Wajib", key: "wajib", width: 12 },
      { header: "Keterangan & Contoh", key: "ket", width: 64 },
    ];
    gayaHeaderRow(panduan.getRow(1), "FF0F172A");
    const catatan = [
      ["NIS", "Ya", "Nomor Induk Siswa unik (format teks agar angka nol di depan tidak terpotong). Contoh: 24001."],
      ["Nama Lengkap", "Ya", "Nama lengkap siswa sesuai buku induk / dapodik. Contoh: Alya Rahmawati."],
      ["Kelas", "Ya*", "Nama kelas sesuai data ruang kelas (mis. X TJKT 1). *Boleh dikosongkan bila kelas tujuan sudah dipilih di form impor."],
      ["Jurusan", "Opsional", "Nama jurusan/program keahlian (mis. TJKT, MPLB, DKV). Dipakai bila kelas baru perlu dibuat otomatis."],
      ["Status", "Opsional", "Isi AKTIF, NONAKTIF, atau PINDAH. Jika dikosongkan otomatis menjadi AKTIF."],
      ["Catatan Impor", "Info", "Hapus baris contoh sebelum mengunggah data asli. Jika NIS sudah ada, data siswa akan diperbarui tanpa menghapus histori nilai."],
    ];
    for (const r of catatan) {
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
        "content-disposition": 'attachment; filename="template-impor-siswa-smktn.xlsx"',
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    return tanganiGalat(e);
  }
}
