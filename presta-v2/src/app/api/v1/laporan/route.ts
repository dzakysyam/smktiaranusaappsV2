import ExcelJS from "exceljs";
import { punyaIzin } from "@/domain/akses";
import { LABEL_STATUS } from "@/domain/presensi";
import { jsonGalat, jsonOk, param, rute } from "@/lib/api";
import { laporan, laporanKeCsv, type FilterLaporan } from "@/lib/layanan";

export const dynamic = "force-dynamic";

const STATUS = ["HADIR", "IZIN", "SAKIT", "TANPA_KETERANGAN", "BELUM_PRESENSI", "TERLAMBAT"] as const;

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2547" } };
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

async function laporanKeXlsx(l: Awaited<ReturnType<typeof laporan>>): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "PRESTA SMK Tiara Nusa One";
  wb.created = new Date();

  // Sheet 1: Rekap Per Kelas
  const wsKelas = wb.addWorksheet("Rekap Per Kelas", { views: [{ state: "frozen", ySplit: 4 }] });
  wsKelas.addRow(["Laporan Presensi PRESTA — SMK Tiara Nusa One"]);
  wsKelas.getRow(1).font = { bold: true, size: 14, color: { argb: "FF0F2547" } };
  wsKelas.addRow([`Periode: ${l.dari} s.d. ${l.sampai} (${l.hariEfektif.length} hari efektif)`]);
  wsKelas.getRow(2).font = { italic: true, size: 10, color: { argb: "FF475569" } };
  wsKelas.addRow([]);

  const headerKelas = wsKelas.addRow(["Kelas", "Total Sesi", "Hadir", "Terlambat", "Izin", "Sakit", "Tanpa Keterangan", "Belum Presensi", "Tingkat Kehadiran (%)"]);
  styleHeaderRow(headerKelas);

  for (const k of l.perKelas) {
    const h = k.hitungan;
    wsKelas.addRow([
      k.nama,
      h.total,
      h.hadir,
      h.terlambat,
      h.izin,
      h.sakit,
      h.tanpaKeterangan,
      h.belum,
      k.tingkat === null ? "-" : k.tingkat,
    ]);
  }
  const totalKelasRow = wsKelas.addRow([
    "TOTAL",
    l.total.total,
    l.total.hadir,
    l.total.terlambat,
    l.total.izin,
    l.total.sakit,
    l.total.tanpaKeterangan,
    l.total.belum,
    l.tingkat === null ? "-" : l.tingkat,
  ]);
  totalKelasRow.font = { bold: true };
  totalKelasRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
  autoFitColumns(wsKelas);

  // Sheet 2: Rekap Per Siswa
  const wsSiswa = wb.addWorksheet("Rekap Per Siswa", { views: [{ state: "frozen", ySplit: 4 }] });
  wsSiswa.addRow(["Rekap Presensi Per Siswa — PRESTA SMK Tiara Nusa One"]);
  wsSiswa.getRow(1).font = { bold: true, size: 14, color: { argb: "FF0F2547" } };
  wsSiswa.addRow([`Periode: ${l.dari} s.d. ${l.sampai} (${l.hariEfektif.length} hari efektif)`]);
  wsSiswa.getRow(2).font = { italic: true, size: 10, color: { argb: "FF475569" } };
  wsSiswa.addRow([]);

  const headerSiswa = wsSiswa.addRow(["NIS", "Nama Siswa", "Kelas", "Hadir", "Terlambat", "Izin", "Sakit", "Tanpa Keterangan", "Belum Presensi", "Tingkat Kehadiran (%)"]);
  styleHeaderRow(headerSiswa);
  wsSiswa.getColumn(1).numFmt = "@";

  for (const r of l.perSiswa) {
    const h = r.hitungan;
    const row = wsSiswa.addRow([
      String(r.nis),
      r.nama,
      r.kelas,
      h.hadir,
      h.terlambat,
      h.izin,
      h.sakit,
      h.tanpaKeterangan,
      h.belum,
      r.tingkat === null ? "-" : r.tingkat,
    ]);
    row.getCell(1).numFmt = "@";
  }
  const totalSiswaRow = wsSiswa.addRow([
    "",
    "TOTAL",
    "",
    l.total.hadir,
    l.total.terlambat,
    l.total.izin,
    l.total.sakit,
    l.total.tanpaKeterangan,
    l.total.belum,
    l.tingkat === null ? "-" : l.tingkat,
  ]);
  totalSiswaRow.font = { bold: true };
  totalSiswaRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };
  autoFitColumns(wsSiswa);

  // Sheet 3 (opsional): Rincian Status jika filter status dipilih
  if (l.rincian.length > 0) {
    const wsRinci = wb.addWorksheet("Rincian Status", { views: [{ state: "frozen", ySplit: 1 }] });
    const headerRinci = wsRinci.addRow(["Tanggal", "NIS", "Nama Siswa", "Kelas", "Status", "Terlambat (menit)", "Jam Masuk", "Jam Pulang", "Keterangan"]);
    styleHeaderRow(headerRinci);
    wsRinci.getColumn(2).numFmt = "@";
    for (const r of l.rincian) {
      const row = wsRinci.addRow([
        r.tanggal,
        String(r.nis),
        r.nama,
        r.kelas,
        LABEL_STATUS[r.status],
        r.terlambat ? r.menitTerlambat : 0,
        r.jamMasuk ?? "",
        r.jamPulang ?? "",
        r.catatan ?? "",
      ]);
      row.getCell(2).numFmt = "@";
    }
    autoFitColumns(wsRinci);
  }

  const arrBuf = await wb.xlsx.writeBuffer();
  return Buffer.from(arrBuf);
}

export const GET = rute(async ({ aktor, store, request }) => {
  const dari = param(request, "dari") ?? "";
  const sampai = param(request, "sampai") ?? "";
  const statusRaw = param(request, "status");
  const status = (STATUS as readonly string[]).includes(statusRaw ?? "") ? (statusRaw as FilterLaporan["status"]) : null;
  const format = param(request, "format");
  if ((format === "csv" || format === "xlsx") && !punyaIzin(aktor, "laporan.unduh")) {
    return jsonGalat(403, "AKSES_DITOLAK", "Peran Anda tidak bisa mengunduh laporan.");
  }
  const jenis = param(request, "jenis") === "rincian" ? "rincian" : "rekap";
  const l = await laporan(store, aktor, { dari, sampai, kelasId: param(request, "kelasId"), status: jenis === "rincian" ? (status ?? "HADIR") : status });
  if (format === "xlsx") {
    const buf = await laporanKeXlsx(l);
    const nama = `presta-rekap-${dari}_${sampai}.xlsx`;
    return new Response(new Uint8Array(buf), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="${nama}"`,
        "cache-control": "no-store",
      },
    });
  }
  if (format === "csv") {
    const nama = `presta-${jenis}-${dari}_${sampai}.csv`;
    return new Response(laporanKeCsv(l, jenis), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${nama}"`,
        "cache-control": "no-store",
      },
    });
  }
  return jsonOk(l);
});
