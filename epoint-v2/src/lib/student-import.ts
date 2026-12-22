import ExcelJS from "exceljs";
import { createStudentSchema, hasFormulaPrefix, neutralizeSpreadsheetCell, type CreateStudentInput } from "./validation";

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMPORT_ROWS = 2000;

const ALLOWED_EXTENSIONS = new Set([".csv", ".xlsx"]);
const ALLOWED_MIME_TYPES = new Set([
  "",
  "text/csv",
  "text/plain",
  "application/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/octet-stream",
]);

export type ImportConflictPolicy = "skip" | "update";

export type ParsedImportRow = {
  readonly rowNumber: number;
  readonly rawNis: string;
  readonly rawNama: string;
  readonly rawKelas: string;
  readonly rawJurusan: string;
  readonly status: "valid" | "duplicate_file" | "duplicate_db" | "invalid";
  readonly errors: readonly string[];
  readonly normalized?: CreateStudentInput;
};

export type ImportPreviewResult = {
  readonly total: number;
  readonly validCount: number;
  readonly duplicateCount: number;
  readonly invalidCount: number;
  readonly rows: readonly ParsedImportRow[];
};

const HEADER_ALIASES: Record<string, string> = {
  nis: "nis",
  noinduk: "nis",
  nisn: "nisn",
  nama: "nama",
  namalengkap: "nama",
  namasiswa: "nama",
  kelas: "namaKelas",
  namakelas: "namaKelas",
  rombel: "namaKelas",
  jurusan: "jurusan",
  programkeahlian: "jurusan",
  jk: "jenisKelamin",
  jeniskelamin: "jenisKelamin",
  kelamin: "jenisKelamin",
  status: "status",
  tahunlulus: "tahunLulus",
};

function normalizeHeader(raw: string): string {
  return raw.replace(/^\uFEFF/, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function validateImportFileMeta(file: { name: string; type: string; size: number }): string | null {
  const lower = file.name.trim().toLowerCase();
  const ext = lower.slice(lower.lastIndexOf("."));
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return "Format file harus .csv atau .xlsx.";
  }
  if (!ALLOWED_MIME_TYPES.has((file.type || "").toLowerCase())) {
    return `Tipe file (${file.type}) tidak diizinkan. Gunakan CSV atau XLSX.`;
  }
  if (file.size <= 0) {
    return "File kosong.";
  }
  if (file.size > MAX_IMPORT_BYTES) {
    return "Ukuran file maksimal 5 MB.";
  }
  return null;
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function parseCsvMatrix(buffer: Buffer): string[][] {
  const text = buffer.toString("utf8").replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const first = lines[0]!;
  const delimiter = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  return lines.map((line) => parseCsvLine(line, delimiter).map((cell) => cell.trim()));
}

export async function parseXlsxMatrix(buffer: Buffer): Promise<string[][]> {
  // Validasi magic bytes ZIP (PK..) untuk mencegah file palsu yang hanya diubah ekstensinya.
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new Error("Isi file XLSX tidak valid (bukan arsip spreadsheet asli).");
  }
  const wb = new ExcelJS.Workbook();
  const ab = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
  await wb.xlsx.load(ab);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error("Workbook XLSX tidak memiliki lembar kerja.");
  const matrix: string[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const vals: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      let str = "";
      const v = cell.value;
      if (v && typeof v === "object" && "formula" in v) {
        str = String((v as { formula?: unknown; result?: unknown }).formula ? `=${(v as { formula?: unknown }).formula}` : "");
      } else if (v && typeof v === "object" && "text" in v) {
        str = String((v as { text?: unknown }).text ?? "");
      } else if (v !== null && v !== undefined) {
        str = String(v);
      }
      vals[colNumber - 1] = str.trim();
    });
    if (vals.some((x) => x && x.length > 0)) {
      matrix.push(Array.from(vals, (x) => x ?? ""));
    }
  });
  return matrix;
}

export async function parseImportBuffer(fileName: string, buffer: Buffer): Promise<string[][]> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".xlsx")) return parseXlsxMatrix(buffer);
  return parseCsvMatrix(buffer);
}

function normalizeJk(raw: string): string {
  const v = raw.trim().toUpperCase();
  if (!v || v === "L" || v === "LAKI-LAKI" || v === "LAKI") return "L";
  if (v === "P" || v === "PEREMPUAN") return "P";
  return v;
}

function normalizeJurusan(raw: string, namaKelas: string): string {
  const v = raw.trim().toUpperCase();
  if (v === "MPLB" || v === "TJKT") return v;
  const cls = namaKelas.toUpperCase();
  if (cls.includes("TJKT")) return "TJKT";
  if (cls.includes("MPLB")) return "MPLB";
  return v;
}

export function validateImportMatrix(
  matrix: readonly (readonly string[])[],
  existingNisSet: ReadonlySet<string>,
): ImportPreviewResult {
  if (matrix.length < 2) {
    return {
      total: 0,
      validCount: 0,
      duplicateCount: 0,
      invalidCount: 1,
      rows: [
        {
          rowNumber: 1,
          rawNis: "",
          rawNama: "",
          rawKelas: "",
          rawJurusan: "",
          status: "invalid",
          errors: ["File harus memuat baris header dan minimal 1 baris data siswa."],
        },
      ],
    };
  }

  const headerRow = matrix[0]!;
  const colIndex = new Map<string, number>();
  headerRow.forEach((h, idx) => {
    const mapped = HEADER_ALIASES[normalizeHeader(h)];
    if (mapped && !colIndex.has(mapped)) colIndex.set(mapped, idx);
  });

  const requiredCols = ["nis", "nama", "namaKelas"];
  const missing = requiredCols.filter((c) => !colIndex.has(c));
  if (missing.length > 0) {
    return {
      total: 0,
      validCount: 0,
      duplicateCount: 0,
      invalidCount: 1,
      rows: [
        {
          rowNumber: 1,
          rawNis: "",
          rawNama: "",
          rawKelas: "",
          rawJurusan: "",
          status: "invalid",
          errors: [`Kolom wajib tidak ditemukan: ${missing.join(", ")}. Gunakan template resmi.`],
        },
      ],
    };
  }

  const dataRows = matrix.slice(1).slice(0, MAX_IMPORT_ROWS);
  const seenNis = new Set<string>();
  const rows: ParsedImportRow[] = [];
  let validCount = 0;
  let duplicateCount = 0;
  let invalidCount = 0;

  dataRows.forEach((cols, i) => {
    const rowNumber = i + 2;
    const get = (key: string) => {
      const idx = colIndex.get(key);
      return idx === undefined ? "" : String(cols[idx] ?? "").trim();
    };
    const rawNis = get("nis");
    const rawNisn = get("nisn");
    const rawNama = get("nama");
    const rawKelas = get("namaKelas");
    const rawJurusan = normalizeJurusan(get("jurusan"), rawKelas);
    const rawJk = normalizeJk(get("jenisKelamin"));
    const rawStatus = (get("status") || "AKTIF").toUpperCase();
    const rawTahunLulus = get("tahunLulus");

    const formulaFields: string[] = [];
    for (const [label, val] of [
      ["NIS", rawNis],
      ["NISN", rawNisn],
      ["Nama", rawNama],
      ["Kelas", rawKelas],
    ] as const) {
      if (val && hasFormulaPrefix(val)) {
        formulaFields.push(`${label} mengandung karakter rumus berbahaya.`);
      }
    }

    if (formulaFields.length > 0) {
      invalidCount += 1;
      rows.push({ rowNumber, rawNis, rawNama, rawKelas, rawJurusan, status: "invalid", errors: formulaFields });
      return;
    }

    const parsed = createStudentSchema.safeParse({
      nis: rawNis,
      nisn: rawNisn,
      nama: rawNama,
      namaKelas: rawKelas,
      jurusan: rawJurusan,
      jenisKelamin: rawJk,
      status: rawStatus,
      tahunLulus: rawTahunLulus,
    });

    if (!parsed.success) {
      invalidCount += 1;
      const errs = parsed.error.issues.map((iss) => iss.message);
      rows.push({ rowNumber, rawNis, rawNama, rawKelas, rawJurusan, status: "invalid", errors: errs });
      return;
    }

    const nisKey = parsed.data.nis.toLowerCase();
    if (seenNis.has(nisKey)) {
      duplicateCount += 1;
      rows.push({
        rowNumber,
        rawNis: parsed.data.nis,
        rawNama: parsed.data.nama,
        rawKelas: parsed.data.namaKelas,
        rawJurusan: parsed.data.jurusan,
        status: "duplicate_file",
        errors: [`NIS ${parsed.data.nis} duplikat di dalam file.`],
        normalized: parsed.data,
      });
      return;
    }
    seenNis.add(nisKey);

    if (existingNisSet.has(nisKey)) {
      duplicateCount += 1;
      rows.push({
        rowNumber,
        rawNis: parsed.data.nis,
        rawNama: parsed.data.nama,
        rawKelas: parsed.data.namaKelas,
        rawJurusan: parsed.data.jurusan,
        status: "duplicate_db",
        errors: [`NIS ${parsed.data.nis} sudah terdaftar di sistem.`],
        normalized: parsed.data,
      });
      return;
    }

    validCount += 1;
    rows.push({
      rowNumber,
      rawNis: parsed.data.nis,
      rawNama: parsed.data.nama,
      rawKelas: parsed.data.namaKelas,
      rawJurusan: parsed.data.jurusan,
      status: "valid",
      errors: [],
      normalized: parsed.data,
    });
  });

  return { total: rows.length, validCount, duplicateCount, invalidCount, rows };
}

export function buildImportReportCsv(
  results: readonly { rowNumber: number; nis: string; outcome: string; reason: string }[],
): string {
  const header = ["baris", "nis", "hasil", "keterangan"].join(",");
  const lines = results.map((r) =>
    [
      neutralizeSpreadsheetCell(r.rowNumber),
      neutralizeSpreadsheetCell(r.nis),
      neutralizeSpreadsheetCell(r.outcome),
      neutralizeSpreadsheetCell(r.reason),
    ].join(","),
  );
  return `\uFEFF${header}\n${lines.join("\n")}`;
}

export async function buildTemplateXlsx(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Template Siswa");
  ws.columns = [
    { header: "nis", key: "nis", width: 18 },
    { header: "nisn", key: "nisn", width: 18 },
    { header: "nama", key: "nama", width: 32 },
    { header: "kelas", key: "kelas", width: 16 },
    { header: "jurusan", key: "jurusan", width: 12 },
    { header: "jenis_kelamin", key: "jenis_kelamin", width: 15 },
    { header: "status", key: "status", width: 12 },
  ];
  ws.getRow(1).font = { bold: true };

  const note = wb.addWorksheet("Petunjuk");
  note.addRow(["Kolom", "Wajib", "Format / Contoh"]);
  note.addRow(["nis", "Ya", "3-30 karakter (huruf/angka/titik/strip). Kunci unik idempoten."]);
  note.addRow(["nisn", "Opsional", "8-20 digit angka."]);
  note.addRow(["nama", "Ya", "Nama lengkap siswa (2-120 karakter)."]);
  note.addRow(["kelas", "Ya", "Contoh format: X MPLB 1, XI TJKT 2, XII MPLB 1."]);
  note.addRow(["jurusan", "Ya", "MPLB atau TJKT."]);
  note.addRow(["jenis_kelamin", "Opsional", "L atau P (bawaan: L)."]);
  note.addRow(["status", "Opsional", "AKTIF, NONAKTIF, LULUS, PINDAH, atau KELUAR (bawaan: AKTIF)."]);
  note.getRow(1).font = { bold: true };
  note.columns.forEach((c) => { c.width = 42; });

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

export function buildTemplateCsv(): string {
  return "\uFEFFnis,nisn,nama,kelas,jurusan,jenis_kelamin,status\n";
}
