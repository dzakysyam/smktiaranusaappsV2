import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { STATUS_TINDAK_LANJUT, type StatusTindakLanjut } from "@/domain/tindak-lanjut";
import { aktorDariRequest, bacaJson, galat, str, tanganiGalat } from "@/lib/api";
import { detailTindakLanjut, ubahTindakLanjut } from "@/lib/layanan";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  try {
    return NextResponse.json(await detailTindakLanjut(h.store, h.aktor, (await ctx.params).id));
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  const b = await bacaJson(req);
  if (!b) return galat(400, "Data tidak terbaca.");
  const status = str(b.status) as StatusTindakLanjut;
  if (!STATUS_TINDAK_LANJUT.includes(status)) return galat(400, "Status tidak dikenal.");
  try {
    const t = await ubahTindakLanjut(h.store, h.aktor, (await ctx.params).id, {
      status,
      rencanaTanggal: b.rencanaTanggal === undefined ? undefined : str(b.rencanaTanggal) || null,
      selesaiTanggal: str(b.selesaiTanggal) || null,
      hasil: b.hasil === undefined ? undefined : str(b.hasil),
      catatan: str(b.catatan) || null,
    });
    return NextResponse.json({ tindakLanjut: t });
  } catch (e) {
    return tanganiGalat(e);
  }
}
