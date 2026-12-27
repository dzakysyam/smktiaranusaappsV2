import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import {
  buildFinanceTemplateWorkbook,
  parseFinanceCsv,
  parseFinanceWorkbook,
  parseRupiahStrict,
} from "../src/lib/finance-import";

test("parseRupiahStrict menolak nominal kosong/nol/invalid dan menerima integer rupiah", () => {
  assert.equal(parseRupiahStrict(""), null);
  assert.equal(parseRupiahStrict("   "), null);
  assert.equal(parseRupiahStrict(null), null);
  assert.equal(parseRupiahStrict("0"), null);
  assert.equal(parseRupiahStrict("-50000"), null);
  assert.equal(parseRupiahStrict("abc"), null);
  assert.equal(parseRupiahStrict("350000"), 350000);
  assert.equal(parseRupiahStrict("Rp 350.000"), 350000);
  assert.equal(parseRupiahStrict(1250000), 1250000);
});

test("buildFinanceTemplateWorkbook menghasilkan 6 sheet resmi", async () => {
  const buf = await buildFinanceTemplateWorkbook();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
  const names = wb.worksheets.map((ws) => ws.name);
  assert.deepEqual(names, ["Tarif", "Tagihan", "Pembayaran", "Alokasi", "Saldo_Awal", "Panduan"]);
});

test("parseFinanceWorkbook menjaga NIS string, memvalidasi duplikat referensi, nominal kosong, dan anti double-counting", async () => {
  const buf = await buildFinanceTemplateWorkbook();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);

  const wsTarif = wb.getWorksheet("Tarif")!;
  wsTarif.addRow(["SPP", 2026, 10, "2026/2027", "TJKT", 350000, "SK Kepsek"]);

  const wsTagihan = wb.getWorksheet("Tagihan")!;
  wsTagihan.addRow(["0012345", "SPP", "2026-07", "2026/2027", 350000, ""]);
  wsTagihan.addRow(["0012346", "SPP", "2026-07", "2026/2027", "", "kosong harus error"]);

  const wsPay = wb.getWorksheet("Pembayaran")!;
  wsPay.addRow(["0012345", "REF-001", "KW-001", "SPP", "2026-07", 350000, "TUNAI", "2026-07-10", "VERIFIED"]);
  wsPay.addRow(["0012345", "REF-001", "KW-002", "SPP", "2026-07", 100000, "TRANSFER", "2026-07-11", "PENDING"]);

  const wsSaldo = wb.getWorksheet("Saldo_Awal")!;
  wsSaldo.addRow(["0012345", "SPP", "2026-07", "2026/2027", 350000, "duplikat tagihan"]);

  const out = Buffer.from(await wb.xlsx.writeBuffer());
  const parsed = await parseFinanceWorkbook(out);

  assert.equal(parsed.tarif.length, 1);
  assert.equal(parsed.tagihan.length, 1);
  assert.equal(parsed.tagihan[0]?.nis, "0012345");
  assert.equal(parsed.pembayaran.length, 1);
  assert.equal(parsed.errors.length, 3);
  assert.ok(parsed.errors.some((e) => e.sheet === "Tagihan" && e.column === "nominal"));
  assert.ok(parsed.errors.some((e) => e.sheet === "Pembayaran" && e.column === "referensi"));
  assert.ok(parsed.errors.some((e) => e.sheet === "Saldo_Awal" && e.message.includes("double counting")));
});

test("parseFinanceCsv mendukung CSV koma dan titik-koma serta mempertahankan NIS string", async () => {
  const csv = [
    "nis;jenis;periode;tahun_ajaran;nominal;catatan",
    "0098765;SPP;2026-08;2026/2027;350000;Resmi",
    "0098766;SPP;2026-08;2026/2027;;Kosong",
  ].join("\n");
  const parsed = await parseFinanceCsv(csv, "Tagihan");
  assert.equal(parsed.tagihan.length, 1);
  assert.equal(parsed.tagihan[0]?.nis, "0098765");
  assert.equal(parsed.errors.length, 1);
  assert.equal(parsed.errors[0]?.column, "nominal");
});
