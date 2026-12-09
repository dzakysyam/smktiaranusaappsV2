import { NextResponse } from 'next/server';
import { assertSameOrigin, readSessionCookieFromRequest, verifySessionDetail } from '@/lib/auth';
import { PhotoError, assertSsoSession, readBodyLimited, getPhotoStore, validatePhoto } from '@/lib/profile-photo';
import { syncPhotoToHumanis } from '@/lib/sync-photo-humanis';

export const dynamic = 'force-dynamic';

function fail(error: unknown) {
  const status = error instanceof PhotoError ? error.status : 500;
  const message = error instanceof PhotoError ? error.message : 'Kesalahan server';
  return NextResponse.json({ error: message }, { status, headers: { 'cache-control': 'no-store' } });
}

function sessionOf(request: Request) {
  const session = verifySessionDetail(readSessionCookieFromRequest(request));
  if (!session) throw new PhotoError(401, 'Sesi diperlukan');
  return session;
}

function sameOrigin(request: Request) {
  if (!assertSameOrigin(request)) throw new PhotoError(403, 'Asal permintaan tidak cocok');
}

/** Foto milik pengguna yang sedang masuk saja; tidak ada parameter subjek. */
export async function GET(request: Request) {
  try {
    const { actor } = sessionOf(request);
    const photo = await getPhotoStore().get(actor.id);
    if (!photo) return new NextResponse(null, { status: 404, headers: { 'cache-control': 'no-store' } });
    return new NextResponse(Buffer.from(photo.bytes), {
      headers: {
        'content-type': photo.mime,
        'cache-control': 'private, max-age=0, must-revalidate',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'",
        'content-disposition': 'inline',
      },
    });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(request: Request) {
  try {
    sameOrigin(request);
    const { actor, sso } = sessionOf(request);
    assertSsoSession(sso);
    const bytes = await readBodyLimited(request);
    const mime = validatePhoto(bytes);
    const meta = await getPhotoStore().put(actor.id, mime, bytes);
    if (actor.role !== 'SISWA') {
      await syncPhotoToHumanis({ method: 'PUT', subject: actor.id, bytes, mime });
    }
    return NextResponse.json({ photoVersion: meta.updatedAt.getTime() }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request) {
  try {
    sameOrigin(request);
    const { actor, sso } = sessionOf(request);
    assertSsoSession(sso);
    await getPhotoStore().remove(actor.id);
    if (actor.role !== 'SISWA') {
      await syncPhotoToHumanis({ method: 'DELETE', subject: actor.id });
    }
    return NextResponse.json({ photoVersion: null }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return fail(error);
  }
}
