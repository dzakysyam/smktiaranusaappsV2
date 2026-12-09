import { NextRequest, NextResponse } from "next/server";
import { parseSessionDetail } from "@/lib/auth";
import { profilePhotoStore } from "@/lib/prisma-profile-store";

/**
 * Status profil untuk sidebar: apakah sesi ini SSO dan apakah sudah ada foto.
 * Bila basis data belum tersedia, foto dianggap belum ada (avatar memakai inisial).
 */
export async function GET(req: NextRequest) {
  const session = parseSessionDetail(req.cookies.get("tu_session")?.value);
  if (!session) {
    return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  let photoVersion: number | null = null;
  let photoAvailable = true;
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
