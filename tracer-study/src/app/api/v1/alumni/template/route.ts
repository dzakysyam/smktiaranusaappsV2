import ExcelJS from 'exceljs';
import { NextResponse } from 'next/server';
import { readSessionCookieFromRequest, verifySessionToken } from '@/lib/auth';
import { canManageTracer } from '@/lib/tracer-domain';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/alumni/template?format=xlsx|csv
 * Template resmi impor massal lulusan Tracer Study (default Excel .xlsx, mendukung CSV).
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
      { error: { code: 'ACCESS_DENIED', message: 'Tidak memiliki izin mengunduh template impor.' } },
      { status: 403 },
    );
  }

  const url = new URL(request.url);
  const format = url.searchParams.get('format')?.toLowerCase() === 'csv' ? 'csv' : 'xlsx';

  if (format === 'csv') {
    const csv = [
      'ID Alumni,Nama Lengkap,Tahun Lulus,Jurusan',
      'ALU-2026-0001,Budi Santoso,2026,TJKT',
      'ALU-2026-0002,Siti Rahmawati,2026,MPLB',
    ].join('\r\n');
    return new NextResponse(`\uFEFF${csv}`, {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="template-impor-lulusan-tracer.csv"',
        'cache-control': 'no-store',
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Tracer Study SMK Tiara Nusa One';
  const ws = wb.addWorksheet('Data_Lulusan');
  ws.addRow(['ID Alumni', 'Nama Lengkap', 'Tahun Lulus', 'Jurusan']);
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF123568' } };

  ws.addRow(['ALU-2026-0001', 'Budi Santoso', 2026, 'TJKT']);
  ws.addRow(['ALU-2026-0002', 'Siti Rahmawati', 2026, 'MPLB']);
  ws.columns = [{ width: 20 }, { width: 28 }, { width: 14 }, { width: 16 }];
  ws.getColumn(1).numFmt = '@';

  const guide = wb.addWorksheet('Panduan');
  guide.addRow(['Kolom', 'Wajib', 'Keterangan']);
  guide.getRow(1).font = { bold: true };
  guide.addRow(['ID Alumni', 'Ya', 'Gunakan ID stabil seperti NIS/NISN/ALU-2026-0001 (format teks).']);
  guide.addRow(['Nama Lengkap', 'Ya', 'Nama lengkap lulusan sesuai ijazah.']);
  guide.addRow(['Tahun Lulus', 'Ya', 'Tahun kelulusan 4 digit (contoh: 2026).']);
  guide.addRow(['Jurusan', 'Ya', 'Kode atau nama kompetensi keahlian (contoh: TJKT, MPLB).']);
  guide.columns = [{ width: 18 }, { width: 10 }, { width: 60 }];

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buf as ArrayBuffer), {
    status: 200,
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': 'attachment; filename="template-impor-lulusan-tracer.xlsx"',
      'cache-control': 'no-store',
    },
  });
}
