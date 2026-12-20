import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, bacaJson, galat, responDenganEtag, str, tanganiGalat } from "@/lib/api";
import { buatFeedback, daftarFeedback } from "@/lib/layanan";

/** Feedback dua arah Guru/Wali Kelas <-> Kepala Sekolah (ETag/304). */
export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  try {
    const hasil = await daftarFeedback(h.store, h.aktor);
    return responDenganEtag(req, `feedback-${hasil.versi}-${h.aktor.sub}-${h.aktor.peran}`, hasil);
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function POST(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  const b = await bacaJson(req);
  if (!b) return galat(400, "Data tidak terbaca.");
  try {
    const utas = await buatFeedback(h.store, h.aktor, {
      kategori: b.kategori,
      subjek: b.subjek,
      isi: b.isi,
      kelasId: str(b.kelasId) || null,
      mapelId: str(b.mapelId) || null,
      penerimaGuruId: str(b.penerimaGuruId) || null,
    });
    return NextResponse.json({ feedback: utas }, { status: 201 });
  } catch (e) {
    return tanganiGalat(e);
  }
}
