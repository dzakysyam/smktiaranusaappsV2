import { z } from "zod";
import { bacaJson, jsonOk, rute } from "@/lib/api";
import { finalisasiKelas } from "@/lib/layanan";

const Skema = z.object({ kelasId: z.string().uuid(), tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).strict();

export const POST = rute(async ({ aktor, store, request }) => {
  const body = await bacaJson(request, Skema);
  return jsonOk(await finalisasiKelas(store, aktor, body));
}, { mutasi: true });
