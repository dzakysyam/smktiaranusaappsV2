import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { peranBolehMasuk } from "@/domain/akses";
import { cr003Disetujui } from "@/lib/api";
import { ambilPhotoStore } from "@/lib/profil-foto-store";
import { parseSessionCookieValue, SESSION_COOKIE_NAME } from "@/lib/session";
import { fetchPhotoMetaFromHumanis } from "@/lib/sync-photo-humanis";

export const dynamic = "force-dynamic";
const NO_STORE = { "cache-control": "no-store" };

/** Status profil untuk avatar/lanyard pojok kanan atas; versi foto disinkronkan dari Humanis bila tersedia. */
export async function GET(req: NextRequest) {
  const sesi = parseSessionCookieValue(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!sesi || !peranBolehMasuk(sesi.peran, cr003Disetujui())) return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401, headers: NO_STORE });
  // Sesi eRapor hanya lahir dari SSO Humanis, jadi selalu bertanda sso.
  const remote = await fetchPhotoMetaFromHumanis({ subject: sesi.sub, username: sesi.username });
  if (remote.available) return NextResponse.json({ sso: true, photoVersion: remote.photoVersion, photoAvailable: true }, { headers: NO_STORE });
  let photoVersion: number | null = null;
  let photoAvailable = true;
  try {
    const meta = await (await ambilPhotoStore()).meta(sesi.sub);
    photoVersion = meta ? meta.updatedAt.getTime() : null;
  } catch {
    photoAvailable = false;
  }
  return NextResponse.json({ sso: true, photoVersion, photoAvailable }, { headers: NO_STORE });
}
