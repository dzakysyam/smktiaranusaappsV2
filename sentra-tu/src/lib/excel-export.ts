import ExcelJS from "exceljs";
import type { FinancePeriodReport } from "./finance-report";
import type { ArrearSummaryRow } from "./student-recap";

const RP_FMT = '"Rp"#,##0;[Red]-"Rp"#,##0';
const PCT_FMT = "0.0%";
const NAVY_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF173B63" },
};
const HEADER_FONT: Partial<ExcelJS.Font> = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };

function formatWibNow(): { display: string; stamp: string } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).formatToParts(now);
  const g = (t: string) => parts.find(p => p.type === t)?.value ?? "00";
  return {
    display: `${g("day")}-${g("month")}-${g("year")} ${g("hour")}:${g("minute")} WIB`,
    stamp: `${g("year")}${g("month")}${g("day")}-${g("hour")}${g("minute")}`,
  };
}

function addKop(ws: ExcelJS.Worksheet, title: string, periodLabel: string, printedBy: string, colCount: number): number {
  const { display } = formatWibNow();
  ws.addRow(["SMK Tiara Nusa"]);
  ws.addRow(["Kompetensi Keahlian: TJKT dan MPLB"]);
  ws.addRow(["Alamat: Jl. Situ Jatijajar No. 04, Tapos, Depok 16451"]);
  ws.addRow([title]);
  ws.addRow([`Periode: ${periodLabel} | Waktu cetak: ${display} | Dicetak oleh: ${printedBy}`]);
  ws.addRow([]);
  ws.getRow(1).font = { bold: true, size: 14 };
  ws.getRow(4).font = { bold: true, size: 12 };
  ws.pageSetup = {
    paperSize: 9,
    orientation: colCount >= 6 ? "landscape" : "portrait",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
  };
  ws.headerFooter = { oddFooter: "&LHalaman &P dari &N" };
  return 7;
}

function styleHeaderRow(ws: ExcelJS.Worksheet, rowIndex: number) {
  const row = ws.getRow(rowIndex);
  row.eachCell(cell => {
    cell.fill = NAVY_FILL;
    cell.font = HEADER_FONT;
    cell.alignment = { vertical: "middle", wrapText: true };
  });
  row.height = 24;
  ws.views = [{ state: "frozen", ySplit: rowIndex, xSplit: 1 }];
  ws.autoFilter = {
    from: { row: rowIndex, column: 1 },
    to: { row: rowIndex, column: row.cellCount },
  };
}

function addSignatureBlock(ws: ExcelJS.Worksheet) {
  ws.addRow([]);
  ws.addRow(["Disusun oleh Staff TU", "", "Diperiksa Kepala TU", "", "Diketahui Kepala Sekolah"]);
  ws.addRow([]);
  ws.addRow([]);
  ws.addRow(["(_______________________)", "", "(_______________________)", "", "(_______________________)"]);
}

function autoFitColumns(ws: ExcelJS.Worksheet) {
  ws.columns.forEach(col => {
    let max = 14;
    col.eachCell?.({ includeEmpty: false }, (cell, r) => {
      if (r <= 5) return;
      const len = String(cell.value ?? "").length;
      if (len > max) max = len;
    });
    col.width = Math.min(max + 4, 38);
  });
}

export async function buildPeriodReportExcel(
  report: FinancePeriodReport,
  printedBy: string,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();

  // 1. Ringkasan
  const sSum = wb.addWorksheet("Ringkasan");
  const hdrSum = addKop(sSum, report.title, report.periodLabel, printedBy, 5);
  sSum.addRow(["Jenis Pembiayaan", "Ditagihkan", "Diterima", "Tunggakan", "Realisasi"]);
  styleHeaderRow(sSum, hdrSum);
  const startSum = hdrSum + 1;
  for (const r of report.byJenis) {
    const idx = sSum.rowCount + 1;
    const row = sSum.addRow([
      r.jenis,
      r.billed,
      r.received,
      { formula: `B${idx}-C${idx}` },
      { formula: `IF(B${idx}=0,"Tidak ada tagihan",C${idx}/B${idx})` },
    ]);
    row.getCell(2).numFmt = RP_FMT;
    row.getCell(3).numFmt = RP_FMT;
    row.getCell(4).numFmt = RP_FMT;
    row.getCell(5).numFmt = PCT_FMT;
  }
  const endSum = sSum.rowCount;
  const totSumIdx = endSum + 1;
  const totSum = sSum.addRow([
    "Total",
    { formula: `SUM(B${startSum}:B${endSum})` },
    { formula: `SUM(C${startSum}:C${endSum})` },
    { formula: `SUM(D${startSum}:D${endSum})` },
    { formula: `IF(B${totSumIdx}=0,"Tidak ada tagihan",C${totSumIdx}/B${totSumIdx})` },
  ]);
  totSum.font = { bold: true };
  totSum.getCell(2).numFmt = RP_FMT;
  totSum.getCell(3).numFmt = RP_FMT;
  totSum.getCell(4).numFmt = RP_FMT;
  totSum.getCell(5).numFmt = PCT_FMT;
  sSum.addRow([]);
  sSum.addRow(["Penerimaan kas pada periode (termasuk pelunasan lama)", report.totals.cashInPeriod]).getCell(2).numFmt = RP_FMT;
  sSum.addRow(["Murid Lunas", report.studentStatus.paidFull, report.studentStatus.paidFullPct]);
  sSum.addRow(["Murid Sebagian", report.studentStatus.partial, report.studentStatus.partialPct]);
  sSum.addRow(["Murid Belum Bayar", report.studentStatus.unpaid, report.studentStatus.unpaidPct]);
  addSignatureBlock(sSum);
  autoFitColumns(sSum);

  // 2. Per Bulan
  const sMonth = wb.addWorksheet("Per Bulan");
  const hdrMonth = addKop(sMonth, `${report.title} - Rincian Bulanan`, report.periodLabel, printedBy, 6);
  sMonth.addRow(["Bulan", "Ditagihkan", "Diterima", "Kas Masuk Periode", "Tunggakan", "Realisasi"]);
  styleHeaderRow(sMonth, hdrMonth);
  const mStart = hdrMonth + 1;
  for (const m of report.monthlySeries) {
    const idx = sMonth.rowCount + 1;
    const row = sMonth.addRow([
      m.label,
      m.billed,
      m.received,
      m.cashInPeriod,
      { formula: `B${idx}-C${idx}` },
      { formula: `IF(B${idx}=0,"Tidak ada tagihan",C${idx}/B${idx})` },
    ]);
    row.getCell(2).numFmt = RP_FMT;
    row.getCell(3).numFmt = RP_FMT;
    row.getCell(4).numFmt = RP_FMT;
    row.getCell(5).numFmt = RP_FMT;
    row.getCell(6).numFmt = PCT_FMT;
  }
  const mEnd = sMonth.rowCount;
  const mTotIdx = mEnd + 1;
  const mTot = sMonth.addRow([
    "Total",
    { formula: `SUM(B${mStart}:B${mEnd})` },
    { formula: `SUM(C${mStart}:C${mEnd})` },
    { formula: `SUM(D${mStart}:D${mEnd})` },
    { formula: `SUM(E${mStart}:E${mEnd})` },
    { formula: `IF(B${mTotIdx}=0,"Tidak ada tagihan",C${mTotIdx}/B${mTotIdx})` },
  ]);
  mTot.font = { bold: true };
  for (const c of [2, 3, 4, 5]) mTot.getCell(c).numFmt = RP_FMT;
  mTot.getCell(6).numFmt = PCT_FMT;
  addSignatureBlock(sMonth);
  autoFitColumns(sMonth);

  // 3. Per Rombel
  const sRombel = wb.addWorksheet("Per Rombel");
  const hdrRombel = addKop(sRombel, `${report.title} - Per Rombel`, report.periodLabel, printedBy, 7);
  sRombel.addRow(["Rombel", "Jurusan", "Murid", "Ditagihkan", "Diterima", "Tunggakan", "Realisasi"]);
  styleHeaderRow(sRombel, hdrRombel);
  const rStart = hdrRombel + 1;
  for (const rb of report.byRombel) {
    const idx = sRombel.rowCount + 1;
    const row = sRombel.addRow([
      rb.rombel,
      rb.jurusan,
      rb.studentCount,
      rb.billed,
      rb.received,
      { formula: `D${idx}-E${idx}` },
      { formula: `IF(D${idx}=0,"Tidak ada tagihan",E${idx}/D${idx})` },
    ]);
    for (const c of [4, 5, 6]) row.getCell(c).numFmt = RP_FMT;
    row.getCell(7).numFmt = PCT_FMT;
  }
  if (report.byRombel.length > 0) {
    const rEnd = sRombel.rowCount;
    const rTotIdx = rEnd + 1;
    const rTot = sRombel.addRow([
      "Total",
      "",
      { formula: `SUM(C${rStart}:C${rEnd})` },
      { formula: `SUM(D${rStart}:D${rEnd})` },
      { formula: `SUM(E${rStart}:E${rEnd})` },
      { formula: `SUM(F${rStart}:F${rEnd})` },
      { formula: `IF(D${rTotIdx}=0,"Tidak ada tagihan",E${rTotIdx}/D${rTotIdx})` },
    ]);
    rTot.font = { bold: true };
    for (const c of [4, 5, 6]) rTot.getCell(c).numFmt = RP_FMT;
    rTot.getCell(7).numFmt = PCT_FMT;
  }
  autoFitColumns(sRombel);

  // 4. Rincian Murid
  const sStu = wb.addWorksheet("Rincian Murid");
  const hdrStu = addKop(sStu, `${report.title} - Rincian Murid`, report.periodLabel, printedBy, 7);
  sStu.addRow(["NIS", "Nama Murid", "Rombel", "Ditagihkan", "Diterima", "Tunggakan", "Status"]);
  styleHeaderRow(sStu, hdrStu);
  for (const st of report.studentDetails) {
    const idx = sStu.rowCount + 1;
    const row = sStu.addRow([
      st.nis,
      st.nama,
      st.rombel,
      st.billed,
      st.received,
      { formula: `D${idx}-E${idx}` },
      st.status,
    ]);
    for (const c of [4, 5, 6]) row.getCell(c).numFmt = RP_FMT;
  }
  autoFitColumns(sStu);

  // 5. Tunggakan
  const sArr = wb.addWorksheet("Tunggakan");
  const hdrArr = addKop(sArr, `${report.title} - Daftar Tunggakan`, report.periodLabel, printedBy, 5);
  sArr.addRow(["NIS", "Nama Murid", "Rombel", "Tunggakan", "Status"]);
  styleHeaderRow(sArr, hdrArr);
  for (const st of report.studentDetails.filter(x => x.arrears > 0)) {
    const row = sArr.addRow([st.nis, st.nama, st.rombel, st.arrears, st.status]);
    row.getCell(4).numFmt = RP_FMT;
  }
  autoFitColumns(sArr);

  // 6. Definisi
  const sDef = wb.addWorksheet("Definisi");
  const hdrDef = addKop(sDef, "Definisi Kolom Laporan Keuangan SENTRA", report.periodLabel, printedBy, 2);
  sDef.addRow(["Istilah", "Definisi Resmi"]);
  styleHeaderRow(sDef, hdrDef);
  sDef.addRow(["Ditagihkan", report.definitions.ditagihkan]);
  sDef.addRow(["Diterima", report.definitions.diterima]);
  sDef.addRow(["Penerimaan kas periode", report.definitions.penerimaanKas]);
  sDef.addRow(["Tunggakan", report.definitions.tunggakan]);
  sDef.addRow(["Persentase realisasi", report.definitions.persentase]);
  sDef.addRow(["Status murid", report.definitions.statusMurid]);
  autoFitColumns(sDef);

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function buildArrearsExcel(
  rows: readonly ArrearSummaryRow[],
  printedBy: string,
): Promise<{ filename: string; buffer: Buffer }> {
  const { stamp } = formatWibNow();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Rekap Tunggakan");
  const hdr = addKop(ws, "Rekapitulasi Tunggakan Semua Murid", "Semua Tahun Ajaran", printedBy, 8);
  ws.addRow(["NIS", "Nama Murid", "Rombel", "Status", "Pangkal", "SPP (Bulan)", "SPP (Nominal)", "Kegiatan", "Total Tunggakan"]);
  styleHeaderRow(ws, hdr);
  const start = hdr + 1;
  for (const r of rows) {
    const idx = ws.rowCount + 1;
    const row = ws.addRow([
      r.nis,
      r.nama,
      r.rombel,
      r.status,
      r.pangkalArrears,
      r.sppMonthsDue,
      r.sppArrears,
      r.kegiatanArrears,
      { formula: `E${idx}+G${idx}+H${idx}` },
    ]);
    for (const c of [5, 7, 8, 9]) row.getCell(c).numFmt = RP_FMT;
  }
  if (rows.length > 0) {
    const end = ws.rowCount;
    const tot = ws.addRow([
      "Total",
      "",
      "",
      "",
      { formula: `SUM(E${start}:E${end})` },
      { formula: `SUM(F${start}:F${end})` },
      { formula: `SUM(G${start}:G${end})` },
      { formula: `SUM(H${start}:H${end})` },
      { formula: `SUM(I${start}:I${end})` },
    ]);
    tot.font = { bold: true };
    for (const c of [5, 7, 8, 9]) tot.getCell(c).numFmt = RP_FMT;
  }
  addSignatureBlock(ws);
  autoFitColumns(ws);
  return {
    filename: `Rekap-Tunggakan-SENTRA_${stamp}.xlsx`,
    buffer: Buffer.from(await wb.xlsx.writeBuffer()),
  };
}

export async function buildSingleStudentExcel(
  recap: {
    student: { nis: string; nama: string; rombel: string; angkatan: number; jurusan: string; status: string };
    totals: { billed: number; paid: number; remaining: number };
    byJenis: { jenis: string; billed: number; paid: number; remaining: number; status: string }[];
  },
  printedBy: string,
): Promise<{ filename: string; buffer: Buffer }> {
  const { stamp } = formatWibNow();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Rekap Murid");
  const hdr = addKop(
    ws,
    `Rekap Pembayaran Murid: ${recap.student.nama} (${recap.student.nis})`,
    `${recap.student.rombel} | Angkatan ${recap.student.angkatan} | Status ${recap.student.status}`,
    printedBy,
    5,
  );
  ws.addRow(["Pembiayaan", "Tagihan", "Dibayar", "Tunggakan", "Status"]);
  styleHeaderRow(ws, hdr);
  const start = hdr + 1;
  for (const j of recap.byJenis) {
    const idx = ws.rowCount + 1;
    const row = ws.addRow([j.jenis, j.billed, j.paid, { formula: `B${idx}-C${idx}` }, j.status]);
    for (const c of [2, 3, 4]) row.getCell(c).numFmt = RP_FMT;
  }
  const end = ws.rowCount;
  const tot = ws.addRow([
    "Total",
    { formula: `SUM(B${start}:B${end})` },
    { formula: `SUM(C${start}:C${end})` },
    { formula: `SUM(D${start}:D${end})` },
    "",
  ]);
  tot.font = { bold: true };
  for (const c of [2, 3, 4]) tot.getCell(c).numFmt = RP_FMT;
  addSignatureBlock(ws);
  autoFitColumns(ws);
  return {
    filename: `Rekap-Murid-${recap.student.nis}_${stamp}.xlsx`,
    buffer: Buffer.from(await wb.xlsx.writeBuffer()),
  };
}
