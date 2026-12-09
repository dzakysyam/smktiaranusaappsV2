import { jsonGalat, jsonOk, param } from "@/lib/api";
import { alamatKlien, bolehLewat } from "@/lib/batas-laju";
import { bacaKonfigIntegrasi, rekapUntukLayanan, SCOPE_REKAP, verifikasiTokenLayanan } from "@/lib/integrasi-layanan";
import { GalatLayanan } from "@/lib/layanan";
import { ambilStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/integrasi/rekap?dari=2026-07-14&sampai=2026-12-19[&kelas=XI TJKT 1][&nis=123,456]
 * Authorization: Bearer <service+jwt, scope attendance:read>
 */
export async function GET(request: Request): Promise<Response> {
  if (!bolehLewat(`integrasi:${alamatKlien(request)}`, 60, 60_000)) return jsonGalat(429, "TERLALU_SERING", "Terlalu banyak permintaan.");
  try {
    const { sub } = verifikasiTokenLayanan(request.headers.get("authorization"), SCOPE_REKAP, bacaKonfigIntegrasi());
    const nis = param(request, "nis");
    const hasil = await rekapUntukLayanan(await ambilStore(), {
      dari: param(request, "dari") ?? "",
      sampai: param(request, "sampai") ?? "",
      kelas: param(request, "kelas"),
      nis: nis ? nis.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 2000) : undefined,
    });
    console.info(`[presta] rekap dibaca oleh ${sub}: ${hasil.dari}..${hasil.sampai}, ${hasil.siswa.length} siswa`);
    return jsonOk(hasil);
  } catch (e) {
    if (e instanceof GalatLayanan) return jsonGalat(e.status, e.kode, e.message);
    console.error("[presta] galat rute integrasi", e instanceof Error ? e.message : e);
    return jsonGalat(500, "GALAT_SERVER", "Terjadi galat di server.");
  }
}
