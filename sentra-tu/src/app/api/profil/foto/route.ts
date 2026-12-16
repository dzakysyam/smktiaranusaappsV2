import { NextRequest, NextResponse } from "next/server";
import { parseSessionDetail } from "@/lib/auth";
import { csrf, respond } from "@/lib/request";
import { profilePhotoStore } from "@/lib/prisma-profile-store";
import { assertSsoSession, readBodyLimited, validatePhoto } from "@/lib/profile-photo";
import { fetchPhotoFromHumanis, syncPhotoToHumanis } from "@/lib/sync-photo-humanis";
import { DomainError } from "@/lib/workflow";

function sessionOf(req: NextRequest) {
  const session = parseSessionDetail(req.cookies.get("tu_session")?.value);
  if (!session) throw new DomainError(401, "Sesi diperlukan");
  return session;
}

function photoHeaders(mime: string, versioned: boolean): Record<string, string> {
  return {
    "content-type": mime,
    "cache-control": versioned ? "private, max-age=31536000, immutable" : "private, max-age=0, must-revalidate",
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'",
    "content-disposition": "inline",
  };
}

/** Foto milik pengguna yang sedang masuk, tersinkron dua arah dengan pusat SSO Humanis. */
export async function GET(req: NextRequest) {
  try {
    const { actor, sso } = sessionOf(req);
    const requestedVersion = req.nextUrl.searchParams.get("v");
    const local = await profilePhotoStore.get(actor.subject).catch(() => null);

    if (sso) {
      const localMatches =
        local !== null &&
        requestedVersion !== null &&
        Math.abs(local.updatedAt.getTime() - Number(requestedVersion)) < 5_000;
      if (!localMatches) {
        const remote = await fetchPhotoFromHumanis({ subject: actor.subject });
        if (remote.status === "ok") {
          void profilePhotoStore.put(actor.subject, remote.mime, remote.bytes).catch(() => undefined);
          return new NextResponse(Buffer.from(remote.bytes), {
            headers: photoHeaders(remote.mime, Boolean(requestedVersion)),
          });
        }
        if (remote.status === "not_found") {
          void profilePhotoStore.remove(actor.subject).catch(() => undefined);
          return new NextResponse(null, { status: 404, headers: { "cache-control": "no-store" } });
        }
      }
    }

    if (!local) return new NextResponse(null, { status: 404, headers: { "cache-control": "no-store" } });
    return new NextResponse(Buffer.from(local.bytes), {
      headers: photoHeaders(local.mime, Boolean(requestedVersion)),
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
    const [meta, synced] = await Promise.all([
      profilePhotoStore.put(actor.subject, mime, bytes),
      syncPhotoToHumanis({ method: "PUT", subject: actor.subject, bytes, mime }),
    ]);
    return NextResponse.json(
      { photoVersion: synced?.photoVersion ?? meta.updatedAt.getTime() },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return respond(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    csrf(req);
    const { actor, sso } = sessionOf(req);
    assertSsoSession(sso);
    await Promise.all([
      profilePhotoStore.remove(actor.subject),
      syncPhotoToHumanis({ method: "DELETE", subject: actor.subject }),
    ]);
    return NextResponse.json({ photoVersion: null }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return respond(error);
  }
}
