import { NextResponse } from "next/server";
import { fetchPhotoFromHumanis, syncPhotoToHumanis } from "@/lib/humanis-integration";
import { deleteProfilePhoto, getProfilePhoto, saveProfilePhoto } from "@/lib/repository";
import { getSession, isSameOriginRequest } from "@/lib/session";

export const dynamic = "force-dynamic";

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

function headersFor(mime: string) {
  return {
    "content-type": mime,
    "cache-control": "private, max-age=0, must-revalidate",
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'",
  };
}

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401 });

  const username = session.username || session.nip || session.nis;
  if (session.auth === "sso") {
    const remote = await fetchPhotoFromHumanis({ subject: session.sub, username });
    if (remote.status === "ok") {
      void saveProfilePhoto(session.sub, remote.mime, remote.bytes).catch(() => undefined);
      return new NextResponse(new Uint8Array(remote.bytes), { headers: headersFor(remote.mime) });
    }
    if (remote.status === "not_found") {
      return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
    }
  }

  const local = await getProfilePhoto(session.sub).catch(() => null);
  if (!local) return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
  return new NextResponse(new Uint8Array(local.data), { headers: headersFor(local.contentType) });
}

export async function PUT(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak cocok" }, { status: 403 });
  }
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401 });

  const mime = (request.headers.get("content-type") || "").split(";")[0]!.trim().toLowerCase();
  if (!ALLOWED_MIMES.has(mime)) {
    return NextResponse.json({ error: "Format foto harus JPG, PNG, atau WebP." }, { status: 400 });
  }
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_PHOTO_BYTES) {
    return NextResponse.json({ error: "Ukuran foto maksimal 2 MB." }, { status: 400 });
  }

  const username = session.username || session.nip || session.nis;
  await saveProfilePhoto(session.sub, mime, bytes).catch(() => undefined);
  const synced = await syncPhotoToHumanis({
    method: "PUT",
    subject: session.sub,
    username,
    bytes,
    mime,
  });

  return NextResponse.json(
    { photoVersion: synced?.photoVersion ?? Date.now() },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak cocok" }, { status: 403 });
  }
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401 });

  const username = session.username || session.nip || session.nis;
  await deleteProfilePhoto(session.sub).catch(() => undefined);
  await syncPhotoToHumanis({
    method: "DELETE",
    subject: session.sub,
    username,
  }).catch(() => undefined);

  return NextResponse.json({ removed: true }, { headers: { "cache-control": "no-store" } });
}
