import ExcelJS from "exceljs";
import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_PERIOD_LABEL } from "@/lib/riasec-instrument";
import { upsertMasterStudent, type StudentStatus } from "@/lib/repository";
import { isSameOriginRequest, requireApiPermission } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 2000;

type ValidStudentRow = {
  readonly rowNumber: number;
  readonly nis: string;
  readonly nama: string;
  readonly kelas: string;
  readonly jenisKelamin: "L" | "P";
  readonly status: StudentStatus;
};

type RowError = {
  readonly rowNumber: number;
  readonly nis?: string;
  readonly message: string;
};

function cellToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "number") {
    return Number.isInteger(val) ? String(val) : String(val).trim();
  }
  if (typeof val === "boolean") return String(val);
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === "object") {
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text ?? "").join("").trim();
    }
    if ("text" in val) return String((val as { text: unknown }).text ?? "").trim();
    if ("result" in val) return String((val as { result: unknown }).result ?? "").trim();
  }
  return String(val).trim();
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseCsvRows(rawText: string): { rowNumber: number; cols: string[] }[] {
  const clean = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = clean.split("\n");
  const firstNonEmpty = lines.find((l) => l.trim().length > 0) ?? "";
  const semi = (firstNonEmpty.match(/;/g) ?? []).length;
  const comma = (firstNonEmpty.match(/,/g) ?? []).length;
  const tab = (firstNonEmpty.match(/\t/g) ?? []).length;
  const delimiter = tab >= semi && tab > comma ? "\t" : semi > comma ? ";" : ",";

  const result: { rowNumber: number; cols: string[] }[] = [];
  lines.forEach((line, idx) => {
    if (!line.trim()) return;
    result.push({ rowNumber: idx + 1, cols: splitCsvLine(line, delimiter) });
  });
  return result;
}

async function parseXlsxRows(buffer: Buffer): Promise<{ rowNumber: number; cols: string[] }[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  const ws = wb.getWorksheet("Master_Siswa") ?? wb.worksheets[0];
  if (!ws) return [];
  const result: { rowNumber: number; cols: string[] }[] = [];
  ws.eachRow((row, rowNumber) => {
    const cols = [1, 2, 3, 4, 5].map((c) => cellToString(row.getCell(c).value));
    if (cols.every((v) => !v)) return;
    result.push({ rowNumber, cols });
  });
  return result;
}

function isHeaderRow(cols: string[]): boolean {
  const c0 = (cols[0] ?? "").toLowerCase();
  const c1 = (cols[1] ?? "").toLowerCase();
  return c0.includes("nis") || c0.includes("nomor induk") || (c1.includes("nama") && c0.length <= 16);
}

function normalizeJk(raw: string): "L" | "P" | null {
  const s = raw.trim().toUpperCase();
  if (s === "L" || s.startsWith("LAKI") || s === "M" || s === "MALE") return "L";
  if (s === "P" || s.startsWith("PEREMPUAN") || s === "F" || s === "FEMALE" || s === "W") return "P";
  return null;
}

function normalizeStatus(raw: string): StudentStatus | null {
  const s = raw.trim().toUpperCase();
  if (!s || s === "AKTIF" || s === "ACTIVE" || s === "YA") return "AKTIF";
  if (s === "NONAKTIF" || s === "NON AKTIF" || s === "TIDAK AKTIF" || s === "KELUAR" || s === "LULUS" || s === "INACTIVE") {
    return "NONAKTIF";
  }
  return null;
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak cocok." }, { status: 403 });
  }
  const auth = await requireApiPermission("bk:master");
  if (!auth.ok) return auth.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Format unggahan harus multipart/form-data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Berkas .xlsx atau .csv wajib dilampirkan." }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "Berkas kosong." }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "Ukuran berkas melebihi batas maksimal 5 MB." }, { status: 413 });
  }

  const modeRaw = String(formData.get("mode") ?? "preview").trim().toLowerCase();
  const mode = modeRaw === "commit" ? "commit" : "preview";
  const periodLabel = String(formData.get("periode") ?? DEFAULT_PERIOD_LABEL).trim() || DEFAULT_PERIOD_LABEL;

  const fileName = file.name.toLowerCase();
  const isXlsx = fileName.endsWith(".xlsx");
  const isCsv = fileName.endsWith(".csv") || fileName.endsWith(".tsv") || fileName.endsWith(".txt");
  if (!isXlsx && !isCsv) {
    return NextResponse.json(
      { error: "Format berkas tidak didukung. Unggah berkas Excel (.xlsx) atau CSV (.csv)." },
      { status: 400 },
    );
  }

  let rawRows: { rowNumber: number; cols: string[] }[];
  try {
    if (isXlsx) {
      const buf = Buffer.from(await file.arrayBuffer());
      rawRows = await parseXlsxRows(buf);
    } else {
      const text = await file.text();
      rawRows = parseCsvRows(text);
    }
  } catch (err) {
    console.error("[riasec] gagal membaca berkas impor siswa:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Berkas tidak dapat dibaca. Pastikan berkas .xlsx atau .csv valid dan tidak rusak." },
      { status: 400 },
    );
  }

  if (rawRows.length === 0) {
    return NextResponse.json({ error: "Tidak ada baris data yang ditemukan di dalam berkas." }, { status: 400 });
  }

  const dataRows = isHeaderRow(rawRows[0]!.cols) ? rawRows.slice(1) : rawRows;
  if (dataRows.length === 0) {
    return NextResponse.json({ error: "Berkas hanya berisi header tanpa data siswa." }, { status: 400 });
  }
  if (dataRows.length > MAX_ROWS) {
    return NextResponse.json(
      { error: `Maksimal ${MAX_ROWS.toLocaleString("id-ID")} baris siswa per impor (ditemukan ${dataRows.length} baris).` },
      { status: 400 },
    );
  }

  const validRows: ValidStudentRow[] = [];
  const errors: RowError[] = [];
  const seenNis = new Set<string>();

  for (const r of dataRows) {
    const nis = (r.cols[0] ?? "").trim();
    const nama = (r.cols[1] ?? "").replace(/\s+/g, " ").trim();
    const kelas = (r.cols[2] ?? "").replace(/\s+/g, " ").trim();
    const jkRaw = (r.cols[3] ?? "").trim();
    const statusRaw = (r.cols[4] ?? "").trim();

    if (!nis) {
      errors.push({ rowNumber: r.rowNumber, message: "NIS kosong." });
      continue;
    }
    if (nis.length < 2 || nis.length > 40 || !/^[0-9A-Za-z.\-/]+$/.test(nis)) {
      errors.push({ rowNumber: r.rowNumber, nis, message: "Format NIS tidak valid (2–40 karakter angka/huruf/titik/strip)." });
      continue;
    }
    if (seenNis.has(nis)) {
      errors.push({ rowNumber: r.rowNumber, nis, message: "NIS duplikat dalam berkas (baris pertama yang dipakai)." });
      continue;
    }
    if (nama.length < 2 || nama.length > 120) {
      errors.push({ rowNumber: r.rowNumber, nis, message: "Nama lengkap wajib 2–120 karakter." });
      continue;
    }
    if (kelas.length < 2 || kelas.length > 40) {
      errors.push({ rowNumber: r.rowNumber, nis, message: "Kelas wajib 2–40 karakter." });
      continue;
    }
    const jk = jkRaw ? normalizeJk(jkRaw) : null;
    if (!jk) {
      errors.push({ rowNumber: r.rowNumber, nis, message: `Jenis kelamin "${jkRaw || "-"}" tidak valid (gunakan L atau P).` });
      continue;
    }
    const status = normalizeStatus(statusRaw);
    if (!status) {
      errors.push({ rowNumber: r.rowNumber, nis, message: `Status "${statusRaw}" tidak valid (gunakan AKTIF atau NONAKTIF).` });
      continue;
    }

    seenNis.add(nis);
    validRows.push({
      rowNumber: r.rowNumber,
      nis,
      nama,
      kelas,
      jenisKelamin: jk,
      status,
    });
  }

  if (mode === "preview") {
    return NextResponse.json(
      {
        data: {
          mode: "preview",
          periodLabel,
          totalRows: dataRows.length,
          validCount: validRows.length,
          errorCount: errors.length,
          errors: errors.slice(0, 50),
          preview: validRows.slice(0, 20),
        },
      },
      { headers: { "cache-control": "no-store" } },
    );
  }

  if (validRows.length === 0) {
    return NextResponse.json(
      { error: "Tidak ada baris valid untuk disimpan. Periksa pesan validasi terlebih dahulu." },
      { status: 400 },
    );
  }

  try {
    let savedCount = 0;
    const CHUNK = 25;
    for (let i = 0; i < validRows.length; i += CHUNK) {
      const slice = validRows.slice(i, i + CHUNK);
      await Promise.all(
        slice.map((item) =>
          upsertMasterStudent({
            nis: item.nis,
            nama: item.nama,
            kelas: item.kelas,
            jenisKelamin: item.jenisKelamin,
            status: item.status,
            periode: periodLabel,
          }),
        ),
      );
      savedCount += slice.length;
    }

    return NextResponse.json(
      {
        data: {
          mode: "commit",
          periodLabel,
          totalRows: dataRows.length,
          savedCount,
          errorCount: errors.length,
          errors: errors.slice(0, 50),
        },
      },
      { status: 201, headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("[riasec] gagal commit impor siswa:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Gagal menyimpan hasil impor siswa ke basis data." }, { status: 503 });
  }
}
