import { z } from "zod";
import { bacaJson, jsonOk, rute } from "@/lib/api";
import { koreksiStatus } from "@/lib/layanan";

const Skema = z
  .object({
    siswaId: z.string().uuid(),
    tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    status: z.enum(["HADIR", "IZIN", "SAKIT", "TANPA_KETERANGAN"]),
    alasan: z.string().max(500),
  })
  .strict();

export const POST = rute(async ({ aktor, store, request }) => {
  const body = await bacaJson(request, Skema);
  return jsonOk(await koreksiStatus(store, aktor, body));
}, { mutasi: true });
