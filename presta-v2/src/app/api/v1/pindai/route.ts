import { z } from "zod";
import { bacaJson, jsonOk, rute } from "@/lib/api";
import { pindai } from "@/lib/layanan";

const Skema = z
  .object({
    isi: z.string().min(1).max(200).optional(),
    nis: z.string().min(1).max(32).optional(),
    sesi: z.enum(["MASUK", "PULANG"]),
    idempotencyKey: z.string().min(1).max(80).optional(),
  })
  .strict()
  .refine((d) => Boolean(d.isi?.trim() || d.nis?.trim()), { message: "Isi QR atau NIS wajib diisi." });

/** Satu pindai QR. Aman diulang: pindai ganda/bersamaan tetap menghasilkan satu catatan. */
export const POST = rute(async ({ aktor, store, request }) => {
  const body = await bacaJson(request, Skema);
  return jsonOk(await pindai(store, aktor, body));
}, { mutasi: true });
