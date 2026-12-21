import type { NextRequest } from "next/server";
import { aktorDariRequest, responDenganEtag, tanganiGalat } from "@/lib/api";
import { ringkasanDasbor } from "@/lib/layanan";

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  try {
    const periodeId = req.nextUrl.searchParams.get("periode")?.trim() || undefined;
    const kelasId = req.nextUrl.searchParams.get("kelas")?.trim() || undefined;
    const hasil = await ringkasanDasbor(h.store, h.aktor, new Date(), { periodeId, kelasId });
    return responDenganEtag(
      req,
      `ringkasan-${hasil.versi}-${h.aktor.sub}-${hasil.peran}-${periodeId ?? "aktif"}-${kelasId ?? "semua"}`,
      hasil,
    );
  } catch (e) {
    return tanganiGalat(e);
  }
}
