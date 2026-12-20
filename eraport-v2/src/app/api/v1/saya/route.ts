import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, tanganiGalat } from "@/lib/api";
import { nilaiSaya } from "@/lib/layanan";

/** Nilai milik siswa sendiri, hanya periode yang rapornya sudah terbit. */
export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  try {
    return NextResponse.json(await nilaiSaya(h.store, h.aktor));
  } catch (e) {
    return tanganiGalat(e);
  }
}
