import ExcelJS from "exceljs";

/**
 * Konversi nilai sel ExcelJS ke string bersih (menjaga NIS tidak terpotong & menangani richText/formula/Date).
 */
export function selKeString(val: ExcelJS.CellValue | undefined | null): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "number") {
    if (!Number.isFinite(val)) return "";
    return Number.isInteger(val) ? String(val) : String(val);
  }
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  if (val instanceof Date) {
    // Jika Excel menyimpan waktu (jam) sebagai Date (epoch 1899-12-30), format sebagai HH:MM.
    const y = val.getUTCFullYear();
    if (y <= 1900) {
      return `${String(val.getUTCHours()).padStart(2, "0")}:${String(val.getUTCMinutes()).padStart(2, "0")}`;
    }
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === "object") {
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text ?? "").join("").trim();
    }
    if ("text" in val && typeof val.text === "string") {
      return val.text.trim();
    }
    if ("result" in val && val.result !== undefined) {
      return selKeString(val.result as ExcelJS.CellValue);
    }
  }
  return String(val).trim();
}

/**
 * Konversi nilai sel jam dari Excel/CSV ke string HH:MM.
 * Mendukung string ("07:00", "7.30"), pecahan hari Excel (0.291666 -> 07:00), atau Date UTC.
 */
export function selKeJam(val: ExcelJS.CellValue | undefined | null): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "number" && Number.isFinite(val) && val >= 0 && val < 1) {
    const totalMenit = Math.round(val * 24 * 60);
    const jam = Math.floor(totalMenit / 60) % 24;
    const menit = totalMenit % 60;
    return `${String(jam).padStart(2, "0")}:${String(menit).padStart(2, "0")}`;
  }
  if (val instanceof Date) {
    return `${String(val.getUTCHours()).padStart(2, "0")}:${String(val.getUTCMinutes()).padStart(2, "0")}`;
  }
  return selKeString(val);
}

/**
 * Parser CSV standar yang mendukung BOM UTF-8, pemisah koma (,) maupun titik koma (;), dan tanda kutip ganda.
 */
export function parseCsvBaris(teks: string): string[][] {
  const bersih = teks.replace(/^\uFEFF/, "");
  const barisList = bersih.split(/\r\n?|\n/);
  let pemisah: "," | ";" | null = null;
  const hasil: string[][] = [];

  for (const rawLine of barisList) {
    if (!rawLine.trim()) continue;
    if (!pemisah) {
      // Deteksi pemisah otomatis berdasarkan kemunculan di luar tanda kutip pada baris pertama
      let koma = 0;
      let semi = 0;
      let kutip = false;
      for (let i = 0; i < rawLine.length; i++) {
        const ch = rawLine[i]!;
        if (ch === '"') kutip = !kutip;
        else if (!kutip) {
          if (ch === ",") koma++;
          else if (ch === ";") semi++;
        }
      }
      pemisah = semi > koma ? ";" : ",";
    }

    const cols: string[] = [];
    let nilai = "";
    let dalamKutip = false;
    for (let j = 0; j < rawLine.length; j++) {
      const ch = rawLine[j]!;
      if (dalamKutip) {
        if (ch === '"') {
          if (rawLine[j + 1] === '"') {
            nilai += '"';
            j++;
          } else {
            dalamKutip = false;
          }
        } else {
          nilai += ch;
        }
      } else if (ch === '"') {
        dalamKutip = true;
      } else if (ch === pemisah) {
        cols.push(nilai.trim());
        nilai = "";
      } else {
        nilai += ch;
      }
    }
    cols.push(nilai.trim());
    if (cols.some((c) => c !== "")) hasil.push(cols);
  }
  return hasil;
}

/** Escape satu sel CSV sesuai RFC 4180. */
export function escapeCsvSel(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return "";
  const s = String(val);
  if (/[",\r\n;]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/** Bangun teks CSV dengan UTF-8 BOM agar Excel langsung membaca karakter Indonesia dengan benar. */
export function bangunCsv(header: readonly string[], rows: readonly (readonly (string | number | null | undefined)[])[]): string {
  const lines = [
    header.map((h) => escapeCsvSel(h)).join(","),
    ...rows.map((r) => r.map((c) => escapeCsvSel(c)).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/** Baca semua baris worksheet Excel (.xlsx) sebagai matriks string (atau formatter sel khusus). */
export async function bacaXlsxMatriks(
  buffer: ArrayBuffer | Uint8Array,
  namaSheetPrioritas?: string,
): Promise<{ namaSheet: string; rows: ExcelJS.CellValue[][] }> {
  const wb = new ExcelJS.Workbook();
  const data = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  await wb.xlsx.load(Buffer.from(data) as unknown as Parameters<typeof wb.xlsx.load>[0]);
  const ws =
    (namaSheetPrioritas ? wb.getWorksheet(namaSheetPrioritas) : undefined) ??
    wb.worksheets[0];
  if (!ws) return { namaSheet: "", rows: [] };

  const rows: ExcelJS.CellValue[][] = [];
  const maxCol = Math.max(ws.columnCount, 1);
  ws.eachRow({ includeEmpty: false }, (row) => {
    const arr: ExcelJS.CellValue[] = [];
    for (let c = 1; c <= maxCol; c++) {
      arr.push(row.getCell(c).value);
    }
    if (arr.some((v) => selKeString(v) !== "")) {
      rows.push(arr);
    }
  });
  return { namaSheet: ws.name, rows };
}

/** Gaya header tabel standar SMK Tiara Nusa One untuk workbook ExcelJS. */
export function gayaHeaderRow(row: ExcelJS.Row, warnaHex = "FF1E3A8A") {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10, name: "Calibri" };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: warnaHex } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });
}

/** Ekspor workbook ExcelJS menjadi Uint8Array untuk NextResponse. */
export async function workbookKeBytes(wb: ExcelJS.Workbook): Promise<Uint8Array> {
  const buf = await wb.xlsx.writeBuffer();
  return new Uint8Array(buf as ArrayBuffer);
}

/** Normalisasi label header kolom (lowercase, tanpa simbol berlebih). */
export function normHeader(s: string): string {
  return s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
