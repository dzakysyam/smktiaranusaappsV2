import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import type { KategoriTindakLanjut } from "@/domain/tindak-lanjut";
import { aktorDariRequest, bacaJson, galat, str, tanganiGalat } from "@/lib/api";
import { buatTindakLanjut, daftarTindakLanjut } from "@/lib/layanan";

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  try {
    return NextResponse.json(await daftarTindakLanjut(h.store, h.aktor));
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function POST(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  const b = await bacaJson(req);
  if (!b) return galat(400, "Data tidak terbaca.");
  const sumber = str(b.sumber);
  if (sumber !== "BAWAH_AMBANG" && sumber !== "CATATAN_UJIAN") return galat(400, "Sumber tindak lanjut tidak dikenal.");
  try {
    const t = await buatTindakLanjut(h.store, h.aktor, {
      sumber,
      siswaId: str(b.siswaId),
      mapelId: str(b.mapelId),
      ujianId: str(b.ujianId) || null,
      kategori: str(b.kategori) as KategoriTindakLanjut,
      catatan: b.catatan,
      rencanaTanggal: str(b.rencanaTanggal) || null,
      penanggungJawabGuruId: str(b.penanggungJawabGuruId) || null,
    });
    return NextResponse.json({ tindakLanjut: t }, { status: 201 });
  } catch (e) {
    return tanganiGalat(e);
  }
}
