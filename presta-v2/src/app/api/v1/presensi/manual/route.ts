import { z } from "zod";
import { bacaJson, jsonOk, rute } from "@/lib/api";
import { catatManual } from "@/lib/layanan";

const Skema = z
  .object({
    siswaId: z.string().uuid("Pilih siswa terlebih dahulu."),
    sesi: z.enum(["MASUK", "PULANG"]),
    jam: z.string().regex(/^\d{2}:\d{2}$/).nullish(),
    jenis: z.enum(["KARTU_HILANG", "KAMERA_GAGAL", "KONEKSI", "LAINNYA"]),
    alasan: z.string().max(500),
  })
  .strict();

export const POST = rute(async ({ aktor, store, request }) => {
  const body = await bacaJson(request, Skema);
  return jsonOk(await catatManual(store, aktor, body));
}, { mutasi: true });
