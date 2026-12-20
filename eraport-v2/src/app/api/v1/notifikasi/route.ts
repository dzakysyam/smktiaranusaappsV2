import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, bacaJson, galat, responDenganEtag, tanganiGalat } from "@/lib/api";
import { daftarNotifikasiAktor, tandaiNotifikasi } from "@/lib/layanan";

/** GET murni read-only (tidak pernah membuat notifikasi saat dibuka/reload). */
export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  try {
    const hasil = await daftarNotifikasiAktor(h.store, h.aktor);
    return responDenganEtag(req, `notif-${hasil.versi}-${h.aktor.sub}-${hasil.belumDibaca}`, hasil);
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function POST(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  const b = await bacaJson(req);
  if (!b) return galat(400, "Data tidak terbaca.");
  const semua = b.semua === true;
  const ids = Array.isArray(b.ids) ? b.ids.filter((x): x is string => typeof x === "string" && x.trim().length > 0) : [];
  if (!semua && ids.length === 0) return galat(400, "Pilih notifikasi yang ingin ditandai dibaca.");
  try {
    return NextResponse.json(await tandaiNotifikasi(h.store, h.aktor, { ids, semua }));
  } catch (e) {
    return tanganiGalat(e);
  }
}
