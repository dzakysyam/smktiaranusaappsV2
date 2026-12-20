import type { NextRequest } from "next/server";
import { aktorDariRequest, responDenganEtag, tanganiGalat } from "@/lib/api";
import { nilaiSaya } from "@/lib/layanan";

/** Nilai milik siswa sendiri, hanya periode yang rapornya sudah terbit. */
export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  try {
    const hasil = await nilaiSaya(h.store, h.aktor);
    return responDenganEtag(req, `saya-${hasil.versi}-${h.aktor.sub}`, hasil);
  } catch (e) {
    return tanganiGalat(e);
  }
}
