import { jsonOk, rute } from "@/lib/api";
import { aktivitasPindaiHariIni } from "@/lib/layanan";

/** Ringkasan presensi & aktivitas pemindaian hari ini untuk halaman pemindai. */
export const GET = rute(async ({ aktor, store }) => {
  return jsonOk(await aktivitasPindaiHariIni(store, aktor));
});
