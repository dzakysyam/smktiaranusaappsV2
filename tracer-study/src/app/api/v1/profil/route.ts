import { NextResponse } from 'next/server';
import { readSessionCookieFromRequest, verifySessionDetail } from '@/lib/auth';
import { getPhotoStore } from '@/lib/profile-photo';

export const dynamic = 'force-dynamic';

/** Status profil untuk sidebar: apakah sesi ini SSO dan apakah sudah ada foto. */
export async function GET(request: Request) {
  const session = verifySessionDetail(readSessionCookieFromRequest(request));
  if (!session) {
    return NextResponse.json({ error: 'Sesi diperlukan' }, { status: 401, headers: { 'cache-control': 'no-store' } });
  }
  const meta = await getPhotoStore().meta(session.actor.id);
  return NextResponse.json(
    { sso: session.sso, photoVersion: meta ? meta.updatedAt.getTime() : null, photoAvailable: true },
    { headers: { 'cache-control': 'no-store' } },
  );
}
