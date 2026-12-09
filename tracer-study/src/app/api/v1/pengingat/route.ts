import { NextResponse } from 'next/server';
import { readSessionCookieFromRequest, verifySessionDetail } from '@/lib/auth';
import { loadReminders } from '@/lib/report-reminder-server';

export const dynamic = 'force-dynamic';

/** Pengingat laporan bidang dari Humanis; hanya untuk petugas yang sudah masuk (bukan alumni). */
export async function GET(request: Request) {
  const session = verifySessionDetail(readSessionCookieFromRequest(request));
  if (!session) {
    return NextResponse.json({ error: 'Sesi diperlukan' }, { status: 401, headers: { 'cache-control': 'no-store' } });
  }
  if (session.actor.role === 'SISWA') {
    return NextResponse.json({ configured: true, items: [], generatedAt: null }, { headers: { 'cache-control': 'no-store' } });
  }
  try {
    return NextResponse.json(await loadReminders(), { headers: { 'cache-control': 'no-store' } });
  } catch {
    return NextResponse.json(
      { configured: true, items: [], generatedAt: null, error: 'Humanis Insight belum bisa dihubungi' },
      { status: 502, headers: { 'cache-control': 'no-store' } },
    );
  }
}
