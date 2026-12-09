import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/session';
import { ambilPhotoStore } from '@/lib/profil-foto-store';
import { sessionFromRequest } from '@/lib/session-from-request';
import { PhotoError, assertSsoSession, readBodyLimited, validatePhoto } from '@/lib/profile-photo';
import { syncPhotoToHumanis } from '@/lib/sync-photo-humanis';

export const dynamic = 'force-dynamic';

function fail(error: unknown) {
  const status = error instanceof PhotoError ? error.status : 500;
  const message = error instanceof PhotoError ? error.message : 'Kesalahan server';
  return NextResponse.json({ error: message }, { status, headers: { 'cache-control': 'no-store' } });
}

function sessionOf(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) throw new PhotoError(401, 'Sesi diperlukan');
  return { subject: session.sub, username: session.username, roles: session.roles, sso: session.auth === 'sso' };
}

function sameOrigin(request: Request) {
  if (!isSameOriginRequest(request)) throw new PhotoError(403, 'Asal permintaan tidak cocok');
}

/** Foto milik pengguna yang sedang masuk saja; tidak ada parameter subjek. */
export async function GET(request: Request) {
  try {
    const { subject } = sessionOf(request);
    const photo = await (await ambilPhotoStore()).get(subject);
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
    const { subject, username, roles, sso } = sessionOf(request);
    assertSsoSession(sso);
    const bytes = await readBodyLimited(request);
    const mime = validatePhoto(bytes);
    const meta = await (await ambilPhotoStore()).put(subject, mime, bytes);
    if (!roles.includes('SISWA')) {
      await syncPhotoToHumanis({ method: 'PUT', subject, username, bytes, mime });
    }
    return NextResponse.json({ photoVersion: meta.updatedAt.getTime() }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request) {
  try {
    sameOrigin(request);
    const { subject, username, roles, sso } = sessionOf(request);
    assertSsoSession(sso);
    await (await ambilPhotoStore()).remove(subject);
    if (!roles.includes('SISWA')) {
      await syncPhotoToHumanis({ method: 'DELETE', subject, username });
    }
    return NextResponse.json({ photoVersion: null }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return fail(error);
  }
}
