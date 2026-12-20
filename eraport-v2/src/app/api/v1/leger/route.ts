import type { NextRequest } from "next/server";
import { aktorDariRequest, responDenganEtag, tanganiGalat } from "@/lib/api";
import { legerKelas } from "@/lib/layanan";

/** Leger nilai per kelas untuk Admin, Kepala Sekolah, dan Wali Kelas binaannya (ETag/304). */
export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const q = req.nextUrl.searchParams;
  try {
    const hasil = await legerKelas(h.store, h.aktor, {
      kelasId: q.get("kelas") ?? undefined,
      periodeId: q.get("periode") ?? undefined,
    });
    return responDenganEtag(req, `leger-${hasil.versi}-${hasil.kelas?.id ?? "none"}-${hasil.periode?.id ?? "none"}-${h.aktor.sub}`, hasil);
  } catch (e) {
    return tanganiGalat(e);
  }
}
