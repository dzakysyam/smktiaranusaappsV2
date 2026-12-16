import { NextResponse } from 'next/server';
import { assertSameOrigin, readSessionCookieFromRequest, verifySessionDetail } from '@/lib/auth';
import { loadReminders, sendFeedbackToHumanis } from '@/lib/report-reminder-server';

export const dynamic = 'force-dynamic';

/** Pengingat laporan & feedback bidang dari Humanis; hanya untuk petugas yang sudah masuk (bukan alumni). */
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

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: 'Asal permintaan tidak cocok' }, { status: 403 });
  }
  const session = verifySessionDetail(readSessionCookieFromRequest(request));
  if (!session || session.actor.role === 'SISWA') {
    return NextResponse.json({ error: 'Sesi staf diperlukan' }, { status: 401 });
  }
  const raw = (await request.json().catch(() => null)) as { message?: unknown } | null;
  const message = typeof raw?.message === 'string' ? raw.message.trim() : '';
  if (message.length < 3 || message.length > 1000) {
    return NextResponse.json({ error: 'Tulis feedback minimal 3 karakter.' }, { status: 400 });
  }
  const isHead = session.actor.role === 'KEPALA_SEKOLAH';
  const result = await sendFeedbackToHumanis({
    authorName: session.actor.displayName || 'Petugas Tracer Study',
    authorRole: isHead ? 'Kepala Sekolah' : 'Bimbingan & Konseling (Tracer)',
    category: isHead ? 'ARAHAN' : 'BALASAN',
    message,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error ?? 'Gagal mengirim feedback.' }, { status: 502 });
  }
  return NextResponse.json({ ok: true }, { status: 201, headers: { 'cache-control': 'no-store' } });
}
