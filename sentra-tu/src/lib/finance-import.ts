import ExcelJS from "exceljs";

export type FinanceSheetName = "Tarif" | "Tagihan" | "Pembayaran" | "Alokasi" | "Saldo_Awal";

export type ImportRowError = {
  sheet: FinanceSheetName;
  row: number;
  column: string;
  message: string;
};

export type ParsedTarifRow = {
  row: number;
  jenis: "PANGKAL" | "SPP" | "KEGIATAN";
  angkatan: number;
  tingkat: number;
  tahunAjaran: string;
  jurusan: string | null;
  nominal: number;
  catatan: string | null;
};

export type ParsedTagihanRow = {
  row: number;
  nis: string;
  jenis: "PANGKAL" | "SPP" | "KEGIATAN";
  period: string;
  tahunAjaran: string;
  nominal: number;
  catatan: string | null;
};

export type ParsedPembayaranRow = {
  row: number;
  nis: string;
  reference: string;
  receiptNo: string | null;
  jenis: "PANGKAL" | "SPP" | "KEGIATAN";
  period: string;
  nominal: number;
  metode: "TUNAI" | "TRANSFER";
  tanggalBayar: string;
  status: "PENDING" | "DITERIMA" | "VERIFIED";
};

export type ParsedAlokasiRow = {
  row: number;
  reference: string;
  nis: string;
  jenis: "PANGKAL" | "SPP" | "KEGIATAN";
  period: string;
  nominal: number;
};

export type ParsedSaldoAwalRow = {
  row: number;
  nis: string;
  jenis: "PANGKAL" | "SPP" | "KEGIATAN";
  period: string;
  tahunAjaran: string;
  nominal: number;
  catatan: string | null;
};

export type ParsedFinanceWorkbook = {
  tarif: ParsedTarifRow[];
  tagihan: ParsedTagihanRow[];
  pembayaran: ParsedPembayaranRow[];
  alokasi: ParsedAlokasiRow[];
  saldoAwal: ParsedSaldoAwalRow[];
  errors: ImportRowError[];
};

const VALID_JENIS = new Set(["PANGKAL", "SPP", "KEGIATAN"]);
const VALID_METODE = new Set(["TUNAI", "TRANSFER"]);
const VALID_STATUS = new Set(["PENDING", "DITERIMA", "VERIFIED"]);
const YEAR_RANGE_RE = /^\d{4}\/\d{4}$/;
const PERIOD_RE = /^[A-Za-z0-9][A-Za-z0-9._/\- ]{1,39}$/;
const REF_RE = /^[A-Za-z0-9][A-Za-z0-9._/\-]{0,99}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Read Excel cell as trimmed string while keeping NIS leading zeros intact. */
function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "object" && "text" in value && typeof (value as { text: unknown }).text === "string") {
    return (value as { text: string }).text.trim();
  }
  if (typeof value === "object" && "result" in value) {
    return cellText((value as { result: unknown }).result);
  }
  return String(value).trim();
}

/**
 * Strictly parse Rupiah integer.
 * Blank string returns null (caller must report error; NEVER silently convert blank to 0).
 */
export function parseRupiahStrict(raw: unknown): number | null {
  const s = cellText(raw);
  if (!s) return null;
  const cleaned = s.replace(/^rp\.?\s*/i, "").replace(/\./g, "").replace(/,/g, "").replace(/\s+/g, "");
  if (!/^\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isSafeInteger(n) || n <= 0 || n > 2_000_000_000) return null;
  return n;
}

function rowToMap(row: ExcelJS.Row, headers: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((h, idx) => {
    out[h] = cellText(row.getCell(idx + 1).value);
  });
  return out;
}

function isBlankRow(map: Record<string, string>): boolean {
  return Object.values(map).every((v) => !v);
}

/** Build official 6-sheet Excel template matching Master Prompt SENTRA Finance. */
export async function buildFinanceTemplateWorkbook(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "SENTRA TU - SMK Tiara Nusa One";
  wb.created = new Date();

  const headerStyle = (row: ExcelJS.Row) => {
    row.font = { bold: true, color: { argb: "FFFFFFFF" } };
    row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF123568" } };
    row.alignment = { vertical: "middle", horizontal: "left" };
    row.height = 24;
  };

  // 1. Tarif
  const wsTarif = wb.addWorksheet("Tarif");
  wsTarif.columns = [
    { header: "jenis", key: "jenis", width: 14 },
    { header: "angkatan", key: "angkatan", width: 12 },
    { header: "tingkat", key: "tingkat", width: 10 },
    { header: "tahun_ajaran", key: "tahun_ajaran", width: 16 },
    { header: "jurusan", key: "jurusan", width: 14 },
    { header: "nominal", key: "nominal", width: 16 },
    { header: "catatan", key: "catatan", width: 32 },
  ];
  headerStyle(wsTarif.getRow(1));

  // 2. Tagihan
  const wsTagihan = wb.addWorksheet("Tagihan");
  wsTagihan.columns = [
    { header: "nis", key: "nis", width: 20 },
    { header: "jenis", key: "jenis", width: 14 },
    { header: "periode", key: "periode", width: 18 },
    { header: "tahun_ajaran", key: "tahun_ajaran", width: 16 },
    { header: "nominal", key: "nominal", width: 16 },
    { header: "catatan", key: "catatan", width: 32 },
  ];
  headerStyle(wsTagihan.getRow(1));
  wsTagihan.getColumn("nis").numFmt = "@";

  // 3. Pembayaran
  const wsPay = wb.addWorksheet("Pembayaran");
  wsPay.columns = [
    { header: "nis", key: "nis", width: 20 },
    { header: "referensi", key: "referensi", width: 24 },
    { header: "no_kuitansi", key: "no_kuitansi", width: 20 },
    { header: "jenis", key: "jenis", width: 14 },
    { header: "periode", key: "periode", width: 18 },
    { header: "nominal", key: "nominal", width: 16 },
    { header: "metode", key: "metode", width: 14 },
    { header: "tanggal_bayar", key: "tanggal_bayar", width: 16 },
    { header: "status", key: "status", width: 16 },
  ];
  headerStyle(wsPay.getRow(1));
  wsPay.getColumn("nis").numFmt = "@";

  // 4. Alokasi
  const wsAlok = wb.addWorksheet("Alokasi");
  wsAlok.columns = [
    { header: "referensi", key: "referensi", width: 24 },
    { header: "nis", key: "nis", width: 20 },
    { header: "jenis", key: "jenis", width: 14 },
    { header: "periode", key: "periode", width: 18 },
    { header: "nominal", key: "nominal", width: 16 },
  ];
  headerStyle(wsAlok.getRow(1));
  wsAlok.getColumn("nis").numFmt = "@";

  // 5. Saldo_Awal
  const wsSaldo = wb.addWorksheet("Saldo_Awal");
  wsSaldo.columns = [
    { header: "nis", key: "nis", width: 20 },
    { header: "jenis", key: "jenis", width: 14 },
    { header: "periode", key: "periode", width: 18 },
    { header: "tahun_ajaran", key: "tahun_ajaran", width: 16 },
    { header: "nominal", key: "nominal", width: 16 },
    { header: "catatan", key: "catatan", width: 36 },
  ];
  headerStyle(wsSaldo.getRow(1));
  wsSaldo.getColumn("nis").numFmt = "@";

  // 6. Panduan
  const wsGuide = wb.addWorksheet("Panduan");
  wsGuide.columns = [
    { header: "Sheet / Kolom", key: "col", width: 28 },
    { header: "Aturan Validasi Resmi", key: "rule", width: 78 },
  ];
  headerStyle(wsGuide.getRow(1));
  const guideRows = [
    ["Umum", "Format file .xlsx (maks. 5 MB). Jangan ubah nama sheet maupun nama kolom baris 1."],
    ["NIS", "WAJIB diformat sebagai Teks (@). Impor keuangan TIDAK membuat siswa baru; NIS harus sudah terdaftar di master siswa E-Point/SENTRA."],
    ["Nominal Rupiah", "Angka bulat positif dalam Rupiah (contoh: 350000). Nilai kosong ditolak dan tidak pernah diubah menjadi 0."],
    ["jenis", "Hanya menerima: PANGKAL, SPP, atau KEGIATAN."],
    ["tahun_ajaran", "Format YYYY/YYYY (contoh: 2026/2027)."],
    ["periode", "Contoh SPP: 2026-07, contoh PANGKAL: SPMB-2026, contoh KEGIATAN: 2026/2027-GANJIL."],
    ["metode (Pembayaran)", "TUNAI atau TRANSFER."],
    ["tanggal_bayar", "Format YYYY-MM-DD (contoh: 2026-07-15)."],
    ["status (Pembayaran)", "PENDING (menunggu verifikasi), DITERIMA (loket), atau VERIFIED (terverifikasi). Transaksi terverifikasi tidak dapat ditimpa."],
    ["referensi & no_kuitansi", "Unik per transaksi pembayaran. Import ulang dengan referensi sama bersifat idempoten (tidak menggandakan data)."],
    ["Saldo_Awal", "Hanya diisi jika histori pembayaran sebelumnya tidak lengkap. Jangan mencatat saldo awal dan histori yang sama dua kali."],
  ];
  for (const [col, rule] of guideRows) wsGuide.addRow({ col, rule });

  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}

/** Parse and validate uploaded finance Excel workbook (.xlsx). */
export async function parseFinanceWorkbook(buffer: Buffer | Uint8Array): Promise<ParsedFinanceWorkbook> {
  const wb = new ExcelJS.Workbook();
  const data = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  await wb.xlsx.load(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer);

  const result: ParsedFinanceWorkbook = {
    tarif: [],
    tagihan: [],
    pembayaran: [],
    alokasi: [],
    saldoAwal: [],
    errors: [],
  };

  const getHeaders = (ws: ExcelJS.Worksheet): string[] => {
    const out: string[] = [];
    ws.getRow(1).eachCell({ includeEmpty: false }, (cell, colNumber) => {
      out[colNumber - 1] = cellText(cell.value).toLowerCase();
    });
    return out;
  };

  // 1. Tarif
  const wsTarif = wb.getWorksheet("Tarif");
  if (wsTarif) {
    const headers = getHeaders(wsTarif);
    wsTarif.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const m = rowToMap(row, headers);
      if (isBlankRow(m)) return;
      const jenis = (m.jenis ?? "").toUpperCase();
      const angkatan = Number(m.angkatan);
      const tingkat = Number(m.tingkat);
      const tahunAjaran = m.tahun_ajaran ?? "";
      const nominal = parseRupiahStrict(m.nominal);
      if (!VALID_JENIS.has(jenis)) result.errors.push({ sheet: "Tarif", row: rowNumber, column: "jenis", message: "Harus PANGKAL, SPP, atau KEGIATAN." });
      if (!Number.isInteger(angkatan) || angkatan < 2015 || angkatan > 2050) result.errors.push({ sheet: "Tarif", row: rowNumber, column: "angkatan", message: "Angkatan tidak valid." });
      if (!Number.isInteger(tingkat) || ![10, 11, 12].includes(tingkat)) result.errors.push({ sheet: "Tarif", row: rowNumber, column: "tingkat", message: "Tingkat harus 10, 11, atau 12." });
      if (!YEAR_RANGE_RE.test(tahunAjaran)) result.errors.push({ sheet: "Tarif", row: rowNumber, column: "tahun_ajaran", message: "Format wajib YYYY/YYYY." });
      if (nominal === null) result.errors.push({ sheet: "Tarif", row: rowNumber, column: "nominal", message: "Nominal Rupiah wajib bilangan bulat positif (tidak boleh kosong/0)." });
      if (VALID_JENIS.has(jenis) && Number.isInteger(angkatan) && [10, 11, 12].includes(tingkat) && YEAR_RANGE_RE.test(tahunAjaran) && nominal !== null) {
        result.tarif.push({
          row: rowNumber,
          jenis: jenis as ParsedTarifRow["jenis"],
          angkatan,
          tingkat,
          tahunAjaran,
          jurusan: m.jurusan?.trim() ? m.jurusan.trim().toUpperCase() : null,
          nominal,
          catatan: m.catatan?.trim() || null,
        });
      }
    });
  }

  // 2. Tagihan
  const wsTagihan = wb.getWorksheet("Tagihan");
  if (wsTagihan) {
    const headers = getHeaders(wsTagihan);
    wsTagihan.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const m = rowToMap(row, headers);
      if (isBlankRow(m)) return;
      const nis = m.nis ?? "";
      const jenis = (m.jenis ?? "").toUpperCase();
      const period = m.periode ?? "";
      const tahunAjaran = m.tahun_ajaran ?? "";
      const nominal = parseRupiahStrict(m.nominal);
      if (!nis) result.errors.push({ sheet: "Tagihan", row: rowNumber, column: "nis", message: "NIS wajib diisi sebagai string." });
      if (!VALID_JENIS.has(jenis)) result.errors.push({ sheet: "Tagihan", row: rowNumber, column: "jenis", message: "Harus PANGKAL, SPP, atau KEGIATAN." });
      if (!PERIOD_RE.test(period)) result.errors.push({ sheet: "Tagihan", row: rowNumber, column: "periode", message: "Periode tagihan tidak valid." });
      if (!YEAR_RANGE_RE.test(tahunAjaran)) result.errors.push({ sheet: "Tagihan", row: rowNumber, column: "tahun_ajaran", message: "Format wajib YYYY/YYYY." });
      if (nominal === null) result.errors.push({ sheet: "Tagihan", row: rowNumber, column: "nominal", message: "Nominal Rupiah wajib bilangan bulat positif (tidak boleh kosong/0)." });
      if (nis && VALID_JENIS.has(jenis) && PERIOD_RE.test(period) && YEAR_RANGE_RE.test(tahunAjaran) && nominal !== null) {
        result.tagihan.push({
          row: rowNumber,
          nis,
          jenis: jenis as ParsedTagihanRow["jenis"],
          period,
          tahunAjaran,
          nominal,
          catatan: m.catatan?.trim() || null,
        });
      }
    });
  }

  // 3. Pembayaran
  const wsPay = wb.getWorksheet("Pembayaran");
  if (wsPay) {
    const headers = getHeaders(wsPay);
    const seenRefs = new Set<string>();
    const seenReceipts = new Set<string>();
    wsPay.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const m = rowToMap(row, headers);
      if (isBlankRow(m)) return;
      const nis = m.nis ?? "";
      const reference = m.referensi ?? "";
      const receiptNo = m.no_kuitansi?.trim() || null;
      const jenis = (m.jenis ?? "").toUpperCase();
      const period = m.periode ?? "";
      const nominal = parseRupiahStrict(m.nominal);
      const metode = (m.metode ?? "TUNAI").toUpperCase();
      const tanggalBayar = m.tanggal_bayar ?? "";
      const status = (m.status ?? "PENDING").toUpperCase();
      if (!nis) result.errors.push({ sheet: "Pembayaran", row: rowNumber, column: "nis", message: "NIS wajib diisi." });
      let refOk = false;
      if (!REF_RE.test(reference)) result.errors.push({ sheet: "Pembayaran", row: rowNumber, column: "referensi", message: "Referensi pembayaran wajib diisi (alfanumerik/._/-)." });
      else if (seenRefs.has(reference)) result.errors.push({ sheet: "Pembayaran", row: rowNumber, column: "referensi", message: `Referensi duplikat di file: ${reference}` });
      else {
        seenRefs.add(reference);
        refOk = true;
      }
      let receiptOk = true;
      if (receiptNo) {
        if (seenReceipts.has(receiptNo)) {
          result.errors.push({ sheet: "Pembayaran", row: rowNumber, column: "no_kuitansi", message: `No kuitansi duplikat di file: ${receiptNo}` });
          receiptOk = false;
        } else seenReceipts.add(receiptNo);
      }
      if (!VALID_JENIS.has(jenis)) result.errors.push({ sheet: "Pembayaran", row: rowNumber, column: "jenis", message: "Harus PANGKAL, SPP, atau KEGIATAN." });
      if (!PERIOD_RE.test(period)) result.errors.push({ sheet: "Pembayaran", row: rowNumber, column: "periode", message: "Periode pembayaran tidak valid." });
      if (nominal === null) result.errors.push({ sheet: "Pembayaran", row: rowNumber, column: "nominal", message: "Nominal Rupiah wajib bilangan bulat positif (tidak boleh kosong/0)." });
      if (!VALID_METODE.has(metode)) result.errors.push({ sheet: "Pembayaran", row: rowNumber, column: "metode", message: "Metode harus TUNAI atau TRANSFER." });
      if (!DATE_RE.test(tanggalBayar)) result.errors.push({ sheet: "Pembayaran", row: rowNumber, column: "tanggal_bayar", message: "Format tanggal wajib YYYY-MM-DD." });
      if (!VALID_STATUS.has(status)) result.errors.push({ sheet: "Pembayaran", row: rowNumber, column: "status", message: "Status harus PENDING, DITERIMA, atau VERIFIED." });
      if (nis && refOk && receiptOk && VALID_JENIS.has(jenis) && PERIOD_RE.test(period) && nominal !== null && VALID_METODE.has(metode) && DATE_RE.test(tanggalBayar) && VALID_STATUS.has(status)) {
        result.pembayaran.push({
          row: rowNumber,
          nis,
          reference,
          receiptNo,
          jenis: jenis as ParsedPembayaranRow["jenis"],
          period,
          nominal,
          metode: metode as ParsedPembayaranRow["metode"],
          tanggalBayar,
          status: status as ParsedPembayaranRow["status"],
        });
      }
    });
  }

  // 4. Alokasi
  const wsAlok = wb.getWorksheet("Alokasi");
  if (wsAlok) {
    const headers = getHeaders(wsAlok);
    wsAlok.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const m = rowToMap(row, headers);
      if (isBlankRow(m)) return;
      const reference = m.referensi ?? "";
      const nis = m.nis ?? "";
      const jenis = (m.jenis ?? "").toUpperCase();
      const period = m.periode ?? "";
      const nominal = parseRupiahStrict(m.nominal);
      if (!REF_RE.test(reference)) result.errors.push({ sheet: "Alokasi", row: rowNumber, column: "referensi", message: "Referensi tidak valid." });
      if (!nis) result.errors.push({ sheet: "Alokasi", row: rowNumber, column: "nis", message: "NIS wajib diisi." });
      if (!VALID_JENIS.has(jenis)) result.errors.push({ sheet: "Alokasi", row: rowNumber, column: "jenis", message: "Harus PANGKAL, SPP, atau KEGIATAN." });
      if (!PERIOD_RE.test(period)) result.errors.push({ sheet: "Alokasi", row: rowNumber, column: "periode", message: "Periode tidak valid." });
      if (nominal === null) result.errors.push({ sheet: "Alokasi", row: rowNumber, column: "nominal", message: "Nominal Rupiah wajib bilangan bulat positif." });
      if (REF_RE.test(reference) && nis && VALID_JENIS.has(jenis) && PERIOD_RE.test(period) && nominal !== null) {
        result.alokasi.push({ row: rowNumber, reference, nis, jenis: jenis as ParsedAlokasiRow["jenis"], period, nominal });
      }
    });
  }

  // 5. Saldo_Awal
  const wsSaldo = wb.getWorksheet("Saldo_Awal");
  if (wsSaldo) {
    const headers = getHeaders(wsSaldo);
    wsSaldo.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const m = rowToMap(row, headers);
      if (isBlankRow(m)) return;
      const nis = m.nis ?? "";
      const jenis = (m.jenis ?? "").toUpperCase();
      const period = m.periode ?? "";
      const tahunAjaran = m.tahun_ajaran ?? "";
      const nominal = parseRupiahStrict(m.nominal);
      if (!nis) result.errors.push({ sheet: "Saldo_Awal", row: rowNumber, column: "nis", message: "NIS wajib diisi." });
      if (!VALID_JENIS.has(jenis)) result.errors.push({ sheet: "Saldo_Awal", row: rowNumber, column: "jenis", message: "Harus PANGKAL, SPP, atau KEGIATAN." });
      if (!PERIOD_RE.test(period)) result.errors.push({ sheet: "Saldo_Awal", row: rowNumber, column: "periode", message: "Periode wajib diisi." });
      if (!YEAR_RANGE_RE.test(tahunAjaran)) result.errors.push({ sheet: "Saldo_Awal", row: rowNumber, column: "tahun_ajaran", message: "Format wajib YYYY/YYYY." });
      if (nominal === null) result.errors.push({ sheet: "Saldo_Awal", row: rowNumber, column: "nominal", message: "Nominal Rupiah wajib bilangan bulat positif (tidak boleh kosong/0)." });
      if (nis && VALID_JENIS.has(jenis) && PERIOD_RE.test(period) && YEAR_RANGE_RE.test(tahunAjaran) && nominal !== null) {
        result.saldoAwal.push({ row: rowNumber, nis, jenis: jenis as ParsedSaldoAwalRow["jenis"], period, tahunAjaran, nominal, catatan: m.catatan?.trim() || null });
      }
    });
  }

  // Guard against double counting between Tagihan and Saldo_Awal for the same (nis, jenis, period).
  const tagihanKeys = new Set(result.tagihan.map((r) => `${r.nis}|${r.jenis}|${r.period}`));
  for (const s of result.saldoAwal) {
    const key = `${s.nis}|${s.jenis}|${s.period}`;
    if (tagihanKeys.has(key)) {
      result.errors.push({
        sheet: "Saldo_Awal",
        row: s.row,
        column: "periode",
        message: `Potensi double counting: NIS ${s.nis} (${s.jenis} ${s.period}) sudah ada di sheet Tagihan.`,
      });
    }
  }

  return result;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cols.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

/** Parse and validate single-sheet CSV upload into the same ParsedFinanceWorkbook contract. */
export async function parseFinanceCsv(text: string, sheet: FinanceSheetName): Promise<ParsedFinanceWorkbook> {
  const cleaned = text.replace(/^\uFEFF/, "");
  const lines = cleaned.split(/\r\n?|\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return {
      tarif: [],
      tagihan: [],
      pembayaran: [],
      alokasi: [],
      saldoAwal: [],
      errors: [{ sheet, row: 1, column: "file", message: "File CSV kosong." }],
    };
  }
  const firstLine = lines[0]!;
  const delimiter = firstLine.includes(";") && !firstLine.includes(",") ? ";" : ",";
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheet);
  for (const line of lines) {
    ws.addRow(splitCsvLine(line, delimiter));
  }
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  return parseFinanceWorkbook(buf);
}
