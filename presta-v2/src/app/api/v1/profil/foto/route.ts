import { NextResponse } from 'next/server';
import { isSameOriginRequest } from '@/lib/session';
import { ambilPhotoStore } from '@/lib/profil-foto-store';
import { sessionFromRequest } from '@/lib/session-from-request';
import { PhotoError, assertSsoSession, readBodyLimited, validatePhoto } from '@/lib/profile-photo';
import { fetchPhotoFromHumanis, syncPhotoToHumanis } from '@/lib/sync-photo-humanis';

export const dynamic = 'force-dynamic';

function fail(error: unknown) {
  const status = error instanceof PhotoError ? error.status : 500;
  const message = error instanceof PhotoError ? error.message : 'Kesalahan server';
  return NextResponse.json({ error: message }, { status, headers: { 'cache-control': 'no-store' } });
}

function sessionOf(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) throw new PhotoError(401, 'Sesi diperlukan');
  return { subject: session.sub, username: session.username, sso: session.auth === 'sso' };
}

function sameOrigin(request: Request) {
  if (!isSameOriginRequest(request)) throw new PhotoError(403, 'Asal permintaan tidak cocok');
}

function photoHeaders(mime: string, versioned: boolean): Record<string, string> {
  return {
    'content-type': mime,
    'cache-control': versioned ? 'private, max-age=31536000, immutable' : 'private, max-age=0, must-revalidate',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'",
    'content-disposition': 'inline',
  };
}

/** Foto milik pengguna yang sedang masuk, tersinkron dua arah dengan pusat SSO Humanis. */
export async function GET(request: Request) {
  try {
    const { subject, username, sso } = sessionOf(request);
    const requestedVersion = new URL(request.url).searchParams.get('v');
    const store = await ambilPhotoStore();
    const local = await store.get(subject).catch(() => null);

    if (sso) {
      const localMatches =
        local !== null &&
        requestedVersion !== null &&
        Math.abs(local.updatedAt.getTime() - Number(requestedVersion)) < 5_000;
      if (!localMatches) {
        const remote = await fetchPhotoFromHumanis({ subject, username });
        if (remote.status === 'ok') {
          void store.put(subject, remote.mime, remote.bytes).catch(() => undefined);
          return new NextResponse(Buffer.from(remote.bytes), {
            headers: photoHeaders(remote.mime, Boolean(requestedVersion)),
          });
        }
        if (remote.status === 'not_found') {
          void store.remove(subject).catch(() => undefined);
          return new NextResponse(null, { status: 404, headers: { 'cache-control': 'no-store' } });
        }
      }
    }

    if (!local) return new NextResponse(null, { status: 404, headers: { 'cache-control': 'no-store' } });
    return new NextResponse(Buffer.from(local.bytes), {
      headers: photoHeaders(local.mime, Boolean(requestedVersion)),
    });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(request: Request) {
  try {
    sameOrigin(request);
    const { subject, username, sso } = sessionOf(request);
    assertSsoSession(sso);
    const bytes = await readBodyLimited(request);
    const mime = validatePhoto(bytes);
    const store = await ambilPhotoStore();
    const [meta, synced] = await Promise.all([
      store.put(subject, mime, bytes),
      syncPhotoToHumanis({ method: 'PUT', subject, username, bytes, mime }),
    ]);
    return NextResponse.json(
      { photoVersion: synced?.photoVersion ?? meta.updatedAt.getTime() },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request) {
  try {
    sameOrigin(request);
    const { subject, username, sso } = sessionOf(request);
    assertSsoSession(sso);
    const store = await ambilPhotoStore();
    await Promise.all([
      store.remove(subject),
      syncPhotoToHumanis({ method: 'DELETE', subject, username }),
    ]);
    return NextResponse.json({ photoVersion: null }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return fail(error);
  }
}
