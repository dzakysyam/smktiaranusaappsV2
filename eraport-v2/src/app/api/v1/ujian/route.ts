import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import type { StatusCatatanUjian } from "@/domain/ujian";
import { aktorDariRequest, bacaJson, galat, str, tanganiGalat } from "@/lib/api";
import { catatUjian, daftarCatatanUjian } from "@/lib/layanan";

const STATUS: readonly StatusCatatanUjian[] = ["BELUM_DIVERIFIKASI", "TIDAK_IKUT", "SUSULAN_DIJADWALKAN", "SUSULAN_SELESAI"];

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  try {
    return NextResponse.json(await daftarCatatanUjian(h.store, h.aktor));
  } catch (e) {
    return tanganiGalat(e);
  }
}

/** Mencatat ketidakhadiran pada ujian. Hanya guru pengampu/admin; tidak pernah otomatis dari nilai kosong. */
export async function POST(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  const b = await bacaJson(req);
  if (!b) return galat(400, "Data tidak terbaca.");
  const status = str(b.status) as StatusCatatanUjian;
  if (!STATUS.includes(status)) return galat(400, "Status catatan ujian tidak dikenal.");
  try {
    await catatUjian(h.store, h.aktor, { ujianId: str(b.ujianId), siswaId: str(b.siswaId), status, alasan: b.alasan });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return tanganiGalat(e);
  }
}
