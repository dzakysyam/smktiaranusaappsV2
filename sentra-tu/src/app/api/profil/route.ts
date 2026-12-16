import { NextRequest, NextResponse } from "next/server";
import { parseSessionDetail } from "@/lib/auth";
import { profilePhotoStore } from "@/lib/prisma-profile-store";
import { fetchPhotoMetaFromHumanis } from "@/lib/sync-photo-humanis";

/**
 * Status profil untuk header/sidebar: menyinkronkan versi foto profil langsung dari pusat SSO Humanis
 * sehingga foto yang diunggah di portal mana pun tampil otomatis secara real-time.
 */
export async function GET(req: NextRequest) {
  const session = parseSessionDetail(req.cookies.get("tu_session")?.value);
  if (!session) {
    return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  let photoVersion: number | null = null;
  let photoAvailable = true;

  if (session.sso) {
    const remote = await fetchPhotoMetaFromHumanis({ subject: session.actor.subject });
    if (remote.available) {
      return NextResponse.json(
        { sso: true, photoVersion: remote.photoVersion, photoAvailable: true },
        { headers: { "cache-control": "no-store" } },
      );
    }
  }

  try {
    const meta = await profilePhotoStore.meta(session.actor.subject);
    photoVersion = meta ? meta.updatedAt.getTime() : null;
  } catch {
    photoAvailable = false;
  }
  return NextResponse.json(
    { sso: session.sso, photoVersion, photoAvailable },
    { headers: { "cache-control": "no-store" } },
  );
}
