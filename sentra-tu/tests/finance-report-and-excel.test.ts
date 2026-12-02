import test from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { buildPeriodFinanceReport } from "../src/lib/finance-report";
import { buildPeriodReportExcel } from "../src/lib/excel-export";

test("Laporan pembiayaan: per jenis/bulan/semester/tahun, kas periode, dan kasus Tidak ada tagihan", () => {
  const records = [
    {
      studentId: "s1",
      nis: "20260001",
      nama: "Murid Demo Satu",
      angkatan: 2026,
      jurusan: "TJKT",
      tingkat: 10,
      rombel: "X TJKT 1",
      chargeId: "c1",
      jenis: "SPP" as const,
      period: "2026-07",
      tahunAjaran: "2026/2027",
      amount: 250_000,
      acceptedPayments: [{ amount: 250_000, tanggalBayar: new Date("2026-07-10T03:00:00Z") }],
    },
    {
      studentId: "s2",
      nis: "20260002",
      nama: "Murid Demo Dua",
      angkatan: 2026,
      jurusan: "TJKT",
      tingkat: 10,
      rombel: "X TJKT 1",
      chargeId: "c2",
      jenis: "SPP" as const,
      period: "2026-07",
      tahunAjaran: "2026/2027",
      amount: 250_000,
      acceptedPayments: [{ amount: 100_000, tanggalBayar: new Date("2026-08-05T03:00:00Z") }],
    },
    {
      studentId: "s1",
      nis: "20260001",
      nama: "Murid Demo Satu",
      angkatan: 2026,
      jurusan: "TJKT",
      tingkat: 10,
      rombel: "X TJKT 1",
      chargeId: "c3",
      jenis: "PANGKAL" as const,
      period: "PANGKAL-2026",
      tahunAjaran: "2026/2027",
      amount: 1_000_000,
      acceptedPayments: [],
    },
  ];

  // Semester ganjil 2026/2027 (Juli-Desember) untuk SPP
  const sppSem = buildPeriodFinanceReport(records, {
    jenis: "SPP",
    scope: "semester",
    semester: "ganjil",
    tahunAjaran: "2026/2027",
  });
  assert.equal(sppSem.totals.billed, 500_000);
  assert.equal(sppSem.totals.received, 350_000);
  assert.equal(sppSem.totals.arrears, 150_000);
  assert.equal(sppSem.totals.percent, 70);
  assert.equal(sppSem.totals.percentText, "70.0%");
  assert.equal(sppSem.monthlySeries.length, 6);
  // Juli ditagihkan 500rb, kas masuk di Juli 250rb, kas masuk di Agustus 100rb
  assert.equal(sppSem.monthlySeries[0].cashInPeriod, 250_000);
  assert.equal(sppSem.monthlySeries[1].cashInPeriod, 100_000);
  assert.equal(sppSem.studentStatus.paidFull, 1);
  assert.equal(sppSem.studentStatus.partial, 1);

  // Kasus Ditagihkan = 0 -> "Tidak ada tagihan", bukan 0% atau NaN
  const emptyKegiatan = buildPeriodFinanceReport(records, {
    jenis: "KEGIATAN",
    scope: "yearly",
    tahunAjaran: "2026/2027",
  });
  assert.equal(emptyKegiatan.totals.billed, 0);
  assert.equal(emptyKegiatan.totals.percent, null);
  assert.equal(emptyKegiatan.totals.percentText, "Tidak ada tagihan");
});

test("Ekspor Excel: nama sheet, kop sekolah, rumus SUM & IF Tidak ada tagihan, format Rp", async () => {
  const report = buildPeriodFinanceReport(
    [
      {
        studentId: "s1",
        nis: "20260001",
        nama: "Murid Demo",
        angkatan: 2026,
        jurusan: "TJKT",
        tingkat: 10,
        rombel: "X TJKT 1",
        chargeId: "c1",
        jenis: "SPP",
        period: "2026-07",
        tahunAjaran: "2026/2027",
        amount: 250_000,
        acceptedPayments: [{ amount: 250_000, tanggalBayar: new Date("2026-07-10T03:00:00Z") }],
      },
    ],
    {
      jenis: "SPP",
      scope: "semester",
      semester: "ganjil",
      tahunAjaran: "2026/2027",
    },
  );

  const buf = await buildPeriodReportExcel(report, "Staff Demo");
  const wb = new ExcelJS.Workbook();
  // @ts-expect-error ExcelJS accepts Buffer cleanly
  await wb.xlsx.load(buf);

  const sheetNames = wb.worksheets.map(w => w.name);
  for (const expected of ["Ringkasan", "Per Bulan", "Per Rombel", "Rincian Murid", "Tunggakan", "Definisi"]) {
    assert.ok(sheetNames.includes(expected), `Sheet ${expected} tidak ditemukan`);
  }

  const perBulan = wb.getWorksheet("Per Bulan")!;
  const texts: string[] = [];
  let hasSumFormula = false;
  let hasIfFormula = false;
  let hasRpNumFmt = false;

  perBulan.eachRow(row => {
    row.eachCell(cell => {
      if (cell.numFmt && cell.numFmt.includes('"Rp"#,##0')) hasRpNumFmt = true;
      const v = cell.value as { formula?: string } | string | null;
      if (v && typeof v === "object" && "formula" in v && typeof v.formula === "string") {
        if (v.formula.includes("SUM(")) hasSumFormula = true;
        if (v.formula.includes("Tidak ada tagihan")) hasIfFormula = true;
      } else if (typeof v === "string") {
        texts.push(v);
      }
    });
  });

  assert.equal(hasSumFormula, true);
  assert.equal(hasIfFormula, true);
  assert.equal(hasRpNumFmt, true);
  assert.ok(texts.some(t => t.includes("SMK Tiara Nusa")));
  assert.ok(texts.some(t => t.includes("TJKT") && t.includes("MPLB")));
});
