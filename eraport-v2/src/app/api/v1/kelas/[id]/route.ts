import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, bacaJson, galat, str, tanganiGalat } from "@/lib/api";
import { detailRuangKelas, pindahkanSiswa, simpanRuangKelas, tetapkanWaliKelas, ubahStatusSiswa } from "@/lib/layanan";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const { id } = await ctx.params;
  const periodeId = req.nextUrl.searchParams.get("periode")?.trim() || undefined;
  try {
    const data = await detailRuangKelas(h.store, h.aktor, id, periodeId);
    return NextResponse.json(data, { headers: { "cache-control": "private, no-cache" } });
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  const { id } = await ctx.params;
  const body = await bacaJson(req);
  if (!body) return galat(400, "Isi permintaan harus JSON.");
  const aksi = str(body.aksi) || "ubah_kelas";
  try {
    if (aksi === "ubah_kelas") {
      const kelas = await simpanRuangKelas(h.store, h.aktor, {
        id,
        nama: body.nama,
        tingkat: body.tingkat,
        program: body.program,
      });
      return NextResponse.json({ kelas });
    }
    if (aksi === "tetapkan_wali") {
      const res = await tetapkanWaliKelas(h.store, h.aktor, {
        periodeId: str(body.periodeId) || undefined,
        kelasId: id,
        guruId: body.guruId === null || body.guruId === "" ? null : str(body.guruId),
        catatan: body.catatan,
      });
      return NextResponse.json(res);
    }
    if (aksi === "pindah_siswa") {
      const riwayat = await pindahkanSiswa(h.store, h.aktor, {
        periodeId: str(body.periodeId) || undefined,
        siswaId: body.siswaId,
        keKelasId: body.keKelasId,
        alasan: body.alasan,
      });
      return NextResponse.json({ riwayat });
    }
    if (aksi === "ubah_status_siswa") {
      const siswa = await ubahStatusSiswa(h.store, h.aktor, {
        siswaId: body.siswaId,
        status: body.status,
      });
      return NextResponse.json({ siswa });
    }
    return galat(400, "Aksi tidak dikenal.");
  } catch (e) {
    return tanganiGalat(e);
  }
}
