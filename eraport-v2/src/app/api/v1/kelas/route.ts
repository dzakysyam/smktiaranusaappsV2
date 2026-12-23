import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, bacaJson, galat, str, tanganiGalat } from "@/lib/api";
import { daftarRuangKelas, simpanRuangKelas } from "@/lib/layanan";

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const q = req.nextUrl.searchParams;
  try {
    const data = await daftarRuangKelas(h.store, h.aktor, {
      periodeId: q.get("periode")?.trim() || undefined,
      q: q.get("q")?.trim() || undefined,
      tingkat: q.get("tingkat")?.trim() || undefined,
      program: q.get("program")?.trim() || undefined,
    });
    return NextResponse.json(data, { headers: { "cache-control": "private, no-cache" } });
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function POST(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  const body = await bacaJson(req);
  if (!body) return galat(400, "Isi permintaan harus JSON.");
  try {
    const kelas = await simpanRuangKelas(h.store, h.aktor, {
      nama: str(body.nama),
      tingkat: str(body.tingkat),
      program: str(body.program),
    });
    return NextResponse.json({ kelas }, { status: 201 });
  } catch (e) {
    return tanganiGalat(e);
  }
}
