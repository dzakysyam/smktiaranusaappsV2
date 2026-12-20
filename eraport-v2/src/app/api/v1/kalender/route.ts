import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { tanggalJakarta } from "@/domain/kalender";
import { aktorDariRequest, galat, tanganiGalat } from "@/lib/api";
import { kalender } from "@/lib/layanan";

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const q = req.nextUrl.searchParams;
  const [ty, tm] = tanggalJakarta(new Date()).split("-").map(Number);
  const tahun = Number(q.get("tahun") ?? ty);
  const bulan = Number(q.get("bulan") ?? tm);
  if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100 || !Number.isInteger(bulan) || bulan < 1 || bulan > 12) {
    return galat(400, "Bulan atau tahun tidak sah.");
  }
  try {
    return NextResponse.json(await kalender(h.store, h.aktor, { tahun, bulan, kategori: q.get("kategori") ?? undefined }));
  } catch (e) {
    return tanganiGalat(e);
  }
}
