import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, tanganiGalat } from "@/lib/api";
import { ringkasanDasbor } from "@/lib/layanan";

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  try {
    return NextResponse.json(await ringkasanDasbor(h.store, h.aktor));
  } catch (e) {
    return tanganiGalat(e);
  }
}
