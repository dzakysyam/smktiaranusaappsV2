import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, bacaJson, galat, tanganiGalat } from "@/lib/api";
import { ubahStatusSiswa } from "@/lib/layanan";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  const { id } = await ctx.params;
  const body = await bacaJson(req);
  if (!body) return galat(400, "Isi permintaan harus JSON.");
  try {
    const siswa = await ubahStatusSiswa(h.store, h.aktor, {
      siswaId: id,
      status: body.status,
    });
    return NextResponse.json({ siswa });
  } catch (e) {
    return tanganiGalat(e);
  }
}
