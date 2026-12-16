import { NextResponse } from "next/server";
import { ambilPhotoStore } from "@/lib/profil-foto-store";
import { sessionFromRequest } from "@/lib/session-from-request";
import { fetchPhotoMetaFromHumanis } from "@/lib/sync-photo-humanis";

export const dynamic = "force-dynamic";

/** Status profil untuk header/sidebar: menyinkronkan versi foto profil real-time dari pusat SSO Humanis. */
export async function GET(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const sso = session.auth === "sso";
  if (sso) {
    const remote = await fetchPhotoMetaFromHumanis({ subject: session.sub, username: session.username });
    if (remote.available) {
      return NextResponse.json(
        { sso: true, photoVersion: remote.photoVersion, photoAvailable: true },
        { headers: { "cache-control": "no-store" } },
      );
    }
  }
  let photoVersion: number | null = null;
  let photoAvailable = true;
  try {
    const meta = await (await ambilPhotoStore()).meta(session.sub);
    photoVersion = meta ? meta.updatedAt.getTime() : null;
  } catch {
    photoAvailable = false;
  }
  return NextResponse.json(
    { sso, photoVersion, photoAvailable },
    { headers: { "cache-control": "no-store" } },
  );
}
