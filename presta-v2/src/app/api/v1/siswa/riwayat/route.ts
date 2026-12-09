import { jsonGalat, jsonOk, param, rute } from "@/lib/api";
import { riwayatSiswa } from "@/lib/layanan";

export const dynamic = "force-dynamic";

export const GET = rute(async ({ aktor, store, request }) => {
  const id = param(request, "id");
  if (!id) return jsonGalat(400, "ID_WAJIB", "Parameter id siswa wajib diisi.");
  return jsonOk(await riwayatSiswa(store, aktor, id, { dari: param(request, "dari"), sampai: param(request, "sampai") }));
});
