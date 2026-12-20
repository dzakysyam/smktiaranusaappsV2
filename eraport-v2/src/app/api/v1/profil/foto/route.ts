import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { peranBolehMasuk } from "@/domain/akses";
import { cr003Disetujui } from "@/lib/api";
import { ambilPhotoStore } from "@/lib/profil-foto-store";
import { PhotoError, readBodyLimited, validatePhoto } from "@/lib/profile-photo";
import { isSameOriginRequest, parseSessionCookieValue, SESSION_COOKIE_NAME } from "@/lib/session";
import { fetchPhotoFromHumanis, syncPhotoToHumanis } from "@/lib/sync-photo-humanis";

export const dynamic = "force-dynamic";

function gagal(e: unknown) {
  const status = e instanceof PhotoError ? e.status : 500;
  return NextResponse.json({ error: e instanceof PhotoError ? e.message : "Kesalahan server" }, { status, headers: { "cache-control": "no-store" } });
}

function sesiDari(req: NextRequest) {
  const s = parseSessionCookieValue(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!s || !peranBolehMasuk(s.peran, cr003Disetujui())) throw new PhotoError(401, "Sesi diperlukan");
  return { subject: s.sub, username: s.username };
}

function header(mime: string, berversi: boolean): Record<string, string> {
  return {
    "content-type": mime,
    "cache-control": berversi ? "private, max-age=31536000, immutable" : "private, max-age=0, must-revalidate",
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'",
    "content-disposition": "inline",
  };
}

/** Foto milik pengguna yang sedang masuk (pola sama dengan PRESTA), tersinkron dua arah dengan Humanis bila diizinkan. */
export async function GET(req: NextRequest) {
  try {
    const { subject, username } = sesiDari(req);
    const versi = req.nextUrl.searchParams.get("v");
    const store = await ambilPhotoStore();
    const lokal = await store.get(subject).catch(() => null);
    const cocok = lokal !== null && versi !== null && Math.abs(lokal.updatedAt.getTime() - Number(versi)) < 5_000;
    if (!cocok) {
      const remote = await fetchPhotoFromHumanis({ subject, username });
      if (remote.status === "ok") {
        void store.put(subject, remote.mime, remote.bytes).catch(() => undefined);
        return new NextResponse(Buffer.from(remote.bytes), { headers: header(remote.mime, Boolean(versi)) });
      }
      if (remote.status === "not_found") {
        void store.remove(subject).catch(() => undefined);
        return new NextResponse(null, { status: 404, headers: { "cache-control": "no-store" } });
      }
    }
    if (!lokal) return new NextResponse(null, { status: 404, headers: { "cache-control": "no-store" } });
    return new NextResponse(Buffer.from(lokal.bytes), { headers: header(lokal.mime, Boolean(versi)) });
  } catch (e) {
    return gagal(e);
  }
}

export async function PUT(req: NextRequest) {
  try {
    if (!isSameOriginRequest(req)) throw new PhotoError(403, "Asal permintaan tidak cocok");
    const { subject, username } = sesiDari(req);
    const bytes = await readBodyLimited(req);
    const mime = validatePhoto(bytes);
    const store = await ambilPhotoStore();
    const [meta, sinkron] = await Promise.all([store.put(subject, mime, bytes), syncPhotoToHumanis({ method: "PUT", subject, username, bytes, mime })]);
    return NextResponse.json({ photoVersion: sinkron?.photoVersion ?? meta.updatedAt.getTime(), tersinkron: Boolean(sinkron?.synced) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return gagal(e);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!isSameOriginRequest(req)) throw new PhotoError(403, "Asal permintaan tidak cocok");
    const { subject, username } = sesiDari(req);
    const store = await ambilPhotoStore();
    await Promise.all([store.remove(subject), syncPhotoToHumanis({ method: "DELETE", subject, username })]);
    return NextResponse.json({ photoVersion: null }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return gagal(e);
  }
}
