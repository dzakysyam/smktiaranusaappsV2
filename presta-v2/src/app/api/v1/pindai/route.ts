import { z } from "zod";
import { bacaJson, jsonOk, rute } from "@/lib/api";
import { pindai } from "@/lib/layanan";

const Skema = z.object({ isi: z.string().min(1).max(200), sesi: z.enum(["MASUK", "PULANG"]) }).strict();

/** Satu pindai QR. Aman diulang: pindai ganda/bersamaan tetap menghasilkan satu catatan. */
export const POST = rute(async ({ aktor, store, request }) => {
  const body = await bacaJson(request, Skema);
  return jsonOk(await pindai(store, aktor, body));
}, { mutasi: true });
