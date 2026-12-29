import ExcelJS from 'exceljs';
import { NextResponse } from 'next/server';
import {
  assertSameOrigin,
  readSessionCookieFromRequest,
  verifySessionToken,
} from '@/lib/auth';
import { canManageTracer } from '@/lib/tracer-domain';
import {
  getReadyTracerStore,
  persistTracerRecords,
  type ImportGraduateInput,
} from '@/lib/tracer-store';

export const dynamic = 'force-dynamic';

type RowError = { row: number; message: string };

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object' && 'text' in val && typeof (val as { text: unknown }).text === 'string') {
    return (val as { text: string }).text.trim();
  }
  if (typeof val === 'object' && 'result' in val) {
    return String((val as { result: unknown }).result ?? '').trim();
  }
  return String(val).trim();
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function isHeaderRow(cols: string[]): boolean {
  const first = (cols[0] ?? '').toLowerCase();
  const second = (cols[1] ?? '').toLowerCase();
  return (
    first.includes('alumni') ||
    first === 'id' ||
    first === 'nis' ||
    first === 'nisn' ||
    second.includes('nama')
  );
}

function validateRows(rawRows: Array<{ rowNum: number; cols: string[] }>): {
  valid: ImportGraduateInput[];
  errors: RowError[];
} {
  const valid: ImportGraduateInput[] = [];
  const errors: RowError[] = [];
  const seen = new Set<string>();

  for (const { rowNum, cols } of rawRows) {
    if (cols.every((c) => !c)) continue;
    if (rowNum === 1 && isHeaderRow(cols)) continue;

    const alumniId = (cols[0] ?? '').trim().toUpperCase();
    const fullName = (cols[1] ?? '').trim();
    const yearNum = Number((cols[2] ?? '').trim());
    const major = (cols[3] ?? '').trim().toUpperCase();

    if (alumniId.length < 3 || alumniId.length > 40) {
      errors.push({ row: rowNum, message: 'ID Alumni harus 3-40 karakter.' });
      continue;
    }
    if (fullName.length < 2 || fullName.length > 120) {
      errors.push({ row: rowNum, message: 'Nama lengkap minimal 2 karakter.' });
      continue;
    }
    if (!Number.isInteger(yearNum) || yearNum < 2000 || yearNum > 2100) {
      errors.push({ row: rowNum, message: 'Tahun lulus harus angka 4 digit (2000-2100).' });
      continue;
    }
    if (major.length < 2 || major.length > 40) {
      errors.push({ row: rowNum, message: 'Jurusan minimal 2 karakter.' });
      continue;
    }
    if (seen.has(alumniId)) {
      errors.push({ row: rowNum, message: `ID Alumni duplikat di file: ${alumniId}.` });
      continue;
    }
    seen.add(alumniId);
    valid.push({ alumniId, fullName, graduationYear: yearNum, major });
  }

  return { valid, errors };
}

/**
 * POST /api/v1/alumni/import
 * Impor massal lulusan dari file Excel (.xlsx) atau CSV dengan mode preview & commit.
 */
export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { error: { code: 'CSRF_ORIGIN_MISMATCH', message: 'Asal permintaan tidak cocok.' } },
      { status: 403 },
    );
  }
  const actor = verifySessionToken(readSessionCookieFromRequest(request));
  if (!actor) {
    return NextResponse.json(
      { error: { code: 'NOT_AUTHENTICATED', message: 'Sesi login diperlukan.' } },
      { status: 401 },
    );
  }
  if (!canManageTracer(actor.role)) {
    return NextResponse.json(
      {
        error: {
          code: 'ACCESS_DENIED',
          message: 'Hanya petugas Tracer Study (TU/BK) atau Admin IT yang berwenang mengimpor data lulusan.',
        },
      },
      { status: 403 },
    );
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json(
      { error: { code: 'VALIDATION_ERROR', message: 'Kirim file menggunakan multipart/form-data.' } },
      { status: 400 },
    );
  }

  const file = formData.get('file');
  const mode = formData.get('mode') === 'commit' ? 'commit' : 'preview';

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: { code: 'VALIDATION_ERROR', message: 'Pilih file Excel (.xlsx) atau CSV terlebih dahulu.' } },
      { status: 400 },
    );
  }

  const lowerName = file.name.toLowerCase();
  const rawRows: Array<{ rowNum: number; cols: string[] }> = [];

  if (lowerName.endsWith('.xlsx')) {
    const wb = new ExcelJS.Workbook();
    const arrayBuf = await file.arrayBuffer();
    await wb.xlsx.load(arrayBuf);
    const ws = wb.getWorksheet('Data_Lulusan') ?? wb.worksheets[0];
    if (!ws) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Workbook Excel tidak memiliki sheet.' } },
        { status: 400 },
      );
    }
    ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      rawRows.push({
        rowNum: rowNumber,
        cols: [
          cellToString(row.getCell(1).value),
          cellToString(row.getCell(2).value),
          cellToString(row.getCell(3).value),
          cellToString(row.getCell(4).value),
        ],
      });
    });
  } else if (lowerName.endsWith('.csv') || lowerName.endsWith('.txt')) {
    const text = (await file.text()).replace(/^\uFEFF/, '');
    const lines = text.split(/\r?\n/);
    const firstNonEmpty = lines.find((l) => l.trim().length > 0) ?? '';
    const delimiter =
      (firstNonEmpty.match(/;/g)?.length ?? 0) > (firstNonEmpty.match(/,/g)?.length ?? 0) ? ';' : ',';
    lines.forEach((line, idx) => {
      if (!line.trim()) return;
      rawRows.push({ rowNum: idx + 1, cols: parseCsvLine(line, delimiter) });
    });
  } else {
    return NextResponse.json(
      { error: { code: 'VALIDATION_ERROR', message: 'Format file harus .xlsx atau .csv.' } },
      { status: 400 },
    );
  }

  const { valid, errors } = validateRows(rawRows);
  if (valid.length > 2000) {
    return NextResponse.json(
      { error: { code: 'VALIDATION_ERROR', message: 'Maksimal 2.000 baris lulusan per sekali impor.' } },
      { status: 400 },
    );
  }

  if (mode === 'preview') {
    return NextResponse.json({
      data: {
        mode: 'preview',
        fileName: file.name,
        totalValid: valid.length,
        totalErrors: errors.length,
        preview: valid.slice(0, 30),
        errors: errors.slice(0, 50),
      },
    });
  }

  if (valid.length === 0) {
    return NextResponse.json(
      { error: { code: 'VALIDATION_ERROR', message: 'Tidak ada baris valid untuk disimpan.' } },
      { status: 400 },
    );
  }

  const store = await getReadyTracerStore();
  const result = store.importGraduates(valid, actor.displayName);
  await persistTracerRecords(result.records);

  return NextResponse.json(
    {
      data: {
        mode: 'commit',
        created: result.created,
        updated: result.updated,
        totalErrors: errors.length,
        errors: errors.slice(0, 50),
      },
    },
    { status: 201 },
  );
}
