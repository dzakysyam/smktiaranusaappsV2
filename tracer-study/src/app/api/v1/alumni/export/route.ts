import ExcelJS from 'exceljs';
import { NextResponse } from 'next/server';
import { readSessionCookieFromRequest, verifySessionToken } from '@/lib/auth';
import {
  ACTIVITY_STATUS_LABELS,
  canManageTracer,
  isAlumniActive,
  MAJOR_RELEVANCE_LABELS,
  VERIFICATION_STATUS_LABELS,
} from '@/lib/tracer-domain';
import { getReadyTracerStore } from '@/lib/tracer-store';

export const dynamic = 'force-dynamic';

function csvEscape(value: string): string {
  if (/[",\r\n;]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * GET /api/v1/alumni/export?format=xlsx|csv&year=...&major=...
 * Default format adalah Excel (.xlsx); mendukung CSV juga.
 */
export async function GET(request: Request) {
  const actor = verifySessionToken(readSessionCookieFromRequest(request));
  if (!actor) {
    return NextResponse.json(
      { error: { code: 'NOT_AUTHENTICATED', message: 'Sesi login diperlukan.' } },
      { status: 401 },
    );
  }
  if (actor.role !== 'KEPALA_SEKOLAH' && !canManageTracer(actor.role)) {
    return NextResponse.json(
      { error: { code: 'ACCESS_DENIED', message: 'Role Anda tidak berwenang mengekspor daftar alumni.' } },
      { status: 403 },
    );
  }

  const url = new URL(request.url);
  const format = url.searchParams.get('format')?.toLowerCase() === 'csv' ? 'csv' : 'xlsx';
  const yearParam = url.searchParams.get('year');
  const majorParam = url.searchParams.get('major');

  const store = await getReadyTracerStore();
  const records = store.listAll().filter((rec) => {
    if (yearParam && yearParam !== 'ALL' && String(rec.graduationYear) !== yearParam) return false;
    if (majorParam && majorParam !== 'ALL' && rec.major !== majorParam.trim().toUpperCase()) return false;
    return true;
  });

  const headers = [
    'ID Alumni',
    'Nama Lengkap',
    'Tahun Lulus',
    'Jurusan',
    'Status Data',
    'Status Kegiatan',
    'Perusahaan / Lokasi Usaha',
    'Jabatan / Jenis Usaha',
    'Kampus',
    'Program Studi',
    'Kesesuaian Jurusan',
    'Alasan Penilaian BK',
    'Status Verifikasi',
    'Diverifikasi Oleh',
    'Diperbarui Pada',
  ];

  const rows = records.map((r) => [
    r.alumniId,
    r.fullName,
    String(r.graduationYear),
    r.major,
    isAlumniActive(r) ? 'AKTIF' : 'NONAKTIF',
    ACTIVITY_STATUS_LABELS[r.activityStatus],
    r.company ?? '',
    r.position ?? '',
    r.campus ?? '',
    r.studyProgram ?? '',
    MAJOR_RELEVANCE_LABELS[r.majorRelevance],
    r.relevanceReason ?? '',
    VERIFICATION_STATUS_LABELS[r.verificationStatus],
    r.verifiedBy ?? '',
    r.updatedAt,
  ]);

  if (format === 'csv') {
    const csvLines = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))];
    return new NextResponse(`\uFEFF${csvLines.join('\r\n')}`, {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="data-tracer-study-alumni.csv"',
        'cache-control': 'no-store',
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Tracer Study SMK Tiara Nusa One';
  wb.created = new Date();
  const ws = wb.addWorksheet('Data_Tracer_Study');

  ws.addRow(headers);
  const headRow = ws.getRow(1);
  headRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF123568' } };
  headRow.alignment = { vertical: 'middle', horizontal: 'left' };

  for (const row of rows) {
    ws.addRow(row);
  }

  ws.columns = [
    { width: 18 },
    { width: 26 },
    { width: 13 },
    { width: 14 },
    { width: 13 },
    { width: 28 },
    { width: 26 },
    { width: 22 },
    { width: 24 },
    { width: 22 },
    { width: 20 },
    { width: 28 },
    { width: 20 },
    { width: 20 },
    { width: 22 },
  ];
  ws.views = [{ state: 'frozen', ySplit: 1 }];

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buf as ArrayBuffer), {
    status: 200,
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': 'attachment; filename="data-tracer-study-alumni.xlsx"',
      'cache-control': 'no-store',
    },
  });
}
