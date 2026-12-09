import { punyaIzin } from "@/domain/akses";
import { jsonGalat, jsonOk, param, rute } from "@/lib/api";
import { laporan, laporanKeCsv, type FilterLaporan } from "@/lib/layanan";

export const dynamic = "force-dynamic";

const STATUS = ["HADIR", "IZIN", "SAKIT", "TANPA_KETERANGAN", "BELUM_PRESENSI", "TERLAMBAT"] as const;

export const GET = rute(async ({ aktor, store, request }) => {
  const dari = param(request, "dari") ?? "";
  const sampai = param(request, "sampai") ?? "";
  const statusRaw = param(request, "status");
  const status = (STATUS as readonly string[]).includes(statusRaw ?? "") ? (statusRaw as FilterLaporan["status"]) : null;
  const format = param(request, "format");
  if (format === "csv" && !punyaIzin(aktor, "laporan.unduh")) {
    return jsonGalat(403, "AKSES_DITOLAK", "Peran Anda tidak bisa mengunduh laporan.");
  }
  const jenis = param(request, "jenis") === "rincian" ? "rincian" : "rekap";
  const l = await laporan(store, aktor, { dari, sampai, kelasId: param(request, "kelasId"), status: jenis === "rincian" ? (status ?? "HADIR") : status });
  if (format === "csv") {
    const nama = `presta-${jenis}-${dari}_${sampai}.csv`;
    return new Response(laporanKeCsv(l, jenis), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${nama}"`,
        "cache-control": "no-store",
      },
    });
  }
  return jsonOk(l);
});
