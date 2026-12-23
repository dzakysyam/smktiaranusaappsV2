import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, galat, tanganiGalat } from "@/lib/api";
import { klasemen, type CakupanKlasemen } from "@/lib/layanan";

const CAKUPAN: readonly CakupanKlasemen[] = ["program", "kelas"];

/**
 * Klasemen dihitung ulang di server setiap permintaan dari nilai final terkini (tanpa cache bersama).
 * Dipisahkan berdasarkan jurusan (program) dan periode aktif; tidak pernah menggabungkan lintas jurusan.
 */
export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const q = req.nextUrl.searchParams;
  const c = q.get("cakupan");
  if (c && !CAKUPAN.includes(c as CakupanKlasemen)) {
    return galat(400, "Cakupan klasemen harus dipisahkan per jurusan (program) atau kelas.");
  }
  try {
    const hasil = await klasemen(h.store, h.aktor, {
      cakupan: (c as CakupanKlasemen | null) ?? undefined,
      nilai: q.get("nilai") ?? undefined,
      tingkat: q.get("tingkat") ?? undefined,
      periodeId: q.get("periode") ?? undefined,
    });
    if (!hasil) return NextResponse.json({ kosong: true });
    const etag = `"${hasil.versi}-${hasil.cakupan}-${hasil.nilaiCakupan}-${hasil.filterTingkat}-${hasil.periode.id}"`;
    const headers = { etag, "cache-control": "private, no-cache" };
    if (req.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304, headers });
    return NextResponse.json(hasil, { headers });
  } catch (e) {
    return tanganiGalat(e);
  }
}
