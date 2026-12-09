import { NextResponse } from "next/server";
import { ambilPhotoStore } from "@/lib/profil-foto-store";
import { sessionFromRequest } from "@/lib/session-from-request";

export const dynamic = "force-dynamic";

/** Status profil untuk sidebar: apakah sesi ini SSO dan apakah sudah ada foto. */
export async function GET(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401, headers: { "cache-control": "no-store" } });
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
    { sso: session.auth === "sso", photoVersion, photoAvailable },
    { headers: { "cache-control": "no-store" } },
  );
}
