import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, bacaJson, galat, str, tanganiGalat } from "@/lib/api";
import { aturAmbang, daftarAmbangMapel } from "@/lib/layanan";

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  try {
    return NextResponse.json(await daftarAmbangMapel(h.store, h.aktor));
  } catch (e) {
    return tanganiGalat(e);
  }
}

/** Admin menetapkan ambang per mapel untuk periode aktif, wajib menyebut dasar penetapan. */
export async function POST(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  const b = await bacaJson(req);
  if (!b) return galat(400, "Data tidak terbaca.");
  try {
    await aturAmbang(h.store, h.aktor, { mapelId: str(b.mapelId), nilai: b.nilai, istilah: b.istilah, sumber: b.sumber });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return tanganiGalat(e);
  }
}
