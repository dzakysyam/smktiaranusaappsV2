import { NextRequest, NextResponse } from "next/server";
import { parseSessionDetail } from "@/lib/auth";
import { csrf, respond } from "@/lib/request";
import { profilePhotoStore } from "@/lib/prisma-profile-store";
import { assertSsoSession, readBodyLimited, validatePhoto } from "@/lib/profile-photo";
import { syncPhotoToHumanis } from "@/lib/sync-photo-humanis";
import { DomainError } from "@/lib/workflow";

function sessionOf(req: NextRequest) {
  const session = parseSessionDetail(req.cookies.get("tu_session")?.value);
  if (!session) throw new DomainError(401, "Sesi diperlukan");
  return session;
}

/** Foto milik pengguna yang sedang masuk saja. Tidak ada parameter subjek, jadi foto orang lain tidak bisa dibaca. */
export async function GET(req: NextRequest) {
  try {
    const { actor } = sessionOf(req);
    const photo = await profilePhotoStore.get(actor.subject);
    if (!photo) return new NextResponse(null, { status: 404, headers: { "cache-control": "no-store" } });
    return new NextResponse(Buffer.from(photo.bytes), {
      headers: {
        "content-type": photo.mime,
        "cache-control": "private, max-age=0, must-revalidate",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'",
        "content-disposition": "inline",
      },
    });
  } catch (error) {
    return respond(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    csrf(req);
    const { actor, sso } = sessionOf(req);
    assertSsoSession(sso);
    const bytes = await readBodyLimited(req);
    const mime = validatePhoto(bytes);
    const meta = await profilePhotoStore.put(actor.subject, mime, bytes);
    await syncPhotoToHumanis({ method: "PUT", subject: actor.subject, bytes, mime });
    return NextResponse.json({ photoVersion: meta.updatedAt.getTime() }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return respond(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    csrf(req);
    const { actor, sso } = sessionOf(req);
    assertSsoSession(sso);
    await profilePhotoStore.remove(actor.subject);
    await syncPhotoToHumanis({ method: "DELETE", subject: actor.subject });
    return NextResponse.json({ photoVersion: null }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return respond(error);
  }
}
