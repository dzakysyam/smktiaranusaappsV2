import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, bacaJson, galat, str, tanganiGalat } from "@/lib/api";
import { daftarPenugasan, kelolaGuru, kelolaPengampu, tetapkanWaliKelas } from "@/lib/layanan";

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const periodeId = req.nextUrl.searchParams.get("periode")?.trim() || undefined;
  try {
    const data = await daftarPenugasan(h.store, h.aktor, periodeId);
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
  const aksi = str(body.aksi);
  try {
    if (aksi === "simpan_guru") {
      const guru = await kelolaGuru(h.store, h.aktor, {
        id: str(body.id) || undefined,
        username: body.username,
        nip: body.nip,
        nama: body.nama,
      });
      return NextResponse.json({ guru });
    }
    if (aksi === "tetapkan_wali") {
      const res = await tetapkanWaliKelas(h.store, h.aktor, {
        periodeId: str(body.periodeId) || undefined,
        kelasId: body.kelasId,
        guruId: body.guruId === null || body.guruId === "" ? null : str(body.guruId),
        catatan: body.catatan,
      });
      return NextResponse.json(res);
    }
    if (aksi === "tetapkan_pengampu" || aksi === "hapus_pengampu") {
      const res = await kelolaPengampu(h.store, h.aktor, {
        aksi: aksi === "hapus_pengampu" ? "hapus" : "tetapkan",
        periodeId: str(body.periodeId) || undefined,
        mapelId: body.mapelId,
        kelasId: body.kelasId,
        guruId: body.guruId,
        catatan: body.catatan,
      });
      return NextResponse.json(res);
    }
    return galat(400, "Aksi penugasan tidak dikenal.");
  } catch (e) {
    return tanganiGalat(e);
  }
}
