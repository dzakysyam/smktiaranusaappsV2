import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import type { AksiRapor } from "@/domain/rapor";
import { aktorDariRequest, bacaJson, galat, responDenganEtag, str, tanganiGalat } from "@/lib/api";
import { aksiRapor, daftarRaporKelas } from "@/lib/layanan";

const AKSI: readonly AksiRapor[] = ["AJUKAN", "MINTA_REVISI", "SETUJUI", "TERBITKAN"];

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  try {
    const hasil = await daftarRaporKelas(h.store, h.aktor);
    return responDenganEtag(req, `rapor-${hasil.versi}-${h.aktor.sub}-${h.aktor.peran}`, hasil);
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function POST(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  const b = await bacaJson(req);
  const aksi = str(b?.aksi) as AksiRapor;
  if (!b || !AKSI.includes(aksi)) return galat(400, "Langkah rapor tidak dikenal.");
  try {
    return NextResponse.json(await aksiRapor(h.store, h.aktor, { kelasId: str(b.kelasId), aksi, catatan: b.catatan }));
  } catch (e) {
    return tanganiGalat(e);
  }
}
