import { NextResponse } from 'next/server';
import { readSessionCookieFromRequest, verifySessionDetail } from '@/lib/auth';
import { getPhotoStore } from '@/lib/profile-photo';
import { fetchPhotoMetaFromHumanis } from '@/lib/sync-photo-humanis';

export const dynamic = 'force-dynamic';

/** Status profil untuk header/sidebar: menyinkronkan versi foto profil real-time dari pusat SSO Humanis. */
export async function GET(request: Request) {
  const session = verifySessionDetail(readSessionCookieFromRequest(request));
  if (!session) {
    return NextResponse.json({ error: 'Sesi diperlukan' }, { status: 401, headers: { 'cache-control': 'no-store' } });
  }
  if (session.sso) {
    const remote = await fetchPhotoMetaFromHumanis({ subject: session.actor.id });
    if (remote.available) {
      return NextResponse.json(
        { sso: true, photoVersion: remote.photoVersion, photoAvailable: true },
        { headers: { 'cache-control': 'no-store' } },
      );
    }
  }
  const meta = await getPhotoStore().meta(session.actor.id);
  return NextResponse.json(
    { sso: session.sso, photoVersion: meta ? meta.updatedAt.getTime() : null, photoAvailable: true },
    { headers: { 'cache-control': 'no-store' } },
  );
}
