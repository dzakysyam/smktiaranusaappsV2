import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, bacaJson, galat, str, tanganiGalat } from "@/lib/api";
import { lembarNilai, simpanNilai } from "@/lib/layanan";

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const q = req.nextUrl.searchParams;
  try {
    return NextResponse.json(await lembarNilai(h.store, h.aktor, q.get("mapel") ?? "", q.get("kelas") ?? ""));
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function POST(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  const b = await bacaJson(req);
  if (!b || !Array.isArray(b.entri)) return galat(400, "Data nilai tidak terbaca.");
  const status = str(b.status);
  if (status !== "DRAF" && status !== "FINAL") return galat(400, "Pilih simpan draf atau tetapkan final.");
  const entri = [];
  for (const e of b.entri as unknown[]) {
    const x = e as Record<string, unknown>;
    const v = x.nilaiAkhir;
    if (v !== null && typeof v !== "number") return galat(400, "Nilai harus angka atau kosong.");
    entri.push({ siswaId: str(x.siswaId), nilaiAkhir: v as number | null });
  }
  if (entri.length > 80) return galat(400, "Terlalu banyak baris dalam satu simpan.");
  try {
    return NextResponse.json(await simpanNilai(h.store, h.aktor, { mapelId: str(b.mapelId), kelasId: str(b.kelasId), status, entri }));
  } catch (e) {
    return tanganiGalat(e);
  }
}
