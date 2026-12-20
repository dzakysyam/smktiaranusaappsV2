import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, bacaJson, galat, tanganiGalat } from "@/lib/api";
import { balasAtauUbahFeedback } from "@/lib/layanan";

type Ctx = { params: Promise<{ id: string }> };

/** Membalas atau mengubah status utas feedback sesuai kewenangan peran. */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  const b = await bacaJson(req);
  if (!b) return galat(400, "Data tidak terbaca.");
  try {
    const utas = await balasAtauUbahFeedback(h.store, h.aktor, (await ctx.params).id, {
      isi: b.isi,
      status: b.status,
    });
    return NextResponse.json({ feedback: utas });
  } catch (e) {
    return tanganiGalat(e);
  }
}
