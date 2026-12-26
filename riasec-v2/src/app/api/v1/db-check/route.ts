import { NextResponse } from 'next/server';
import { getPgPool } from '@/lib/pg-pool';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

/** Diagnostik sementara: hanya kode SQLSTATE, tanpa data siswa atau detail koneksi. */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Sesi diperlukan.' }, { status: 401 });
  if (session.role !== 'ADMIN_IT' && session.role !== 'KEPALA_SEKOLAH') {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const pool = getPgPool();
    if (!pool) return NextResponse.json({ stage: 'config', code: 'DATABASE_URL_MISSING' }, { status: 503 });
    const checks: Record<string, string> = {};
    for (const [label, sql] of [
      ['master', "SELECT 1 FROM riasec.master_students WHERE periode = '2026/2027' LIMIT 1"],
      ['assessments', "SELECT 1 FROM riasec.assessments WHERE period_label = '2026/2027' LIMIT 1"],
      ['combined', "SELECT a.id FROM riasec.assessments a WHERE a.period_label = '2026/2027' AND NOT EXISTS (SELECT 1 FROM riasec.master_students m WHERE m.nis = a.nis AND m.periode = a.period_label AND m.status IS DISTINCT FROM 'AKTIF') LIMIT 1"],
    ] as const) {
      try { await pool.query(sql); checks[label] = 'ok'; }
      catch (error) { checks[label] = typeof error === 'object' && error && 'code' in error ? String(error.code) : 'UNKNOWN'; }
    }
    return NextResponse.json({ checks }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ stage: 'connection', code: typeof error === 'object' && error && 'code' in error ? String(error.code) : 'UNKNOWN' }, { status: 503 });
  }
}
