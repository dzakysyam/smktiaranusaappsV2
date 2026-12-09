import { z } from "zod";
import { bacaJson, jsonOk, rute } from "@/lib/api";
import { cabutKartu, terbitkanKartu, terbitkanKartuMassal } from "@/lib/layanan";

const Skema = z.discriminatedUnion("aksi", [
  z.object({ aksi: z.literal("terbitkan"), siswaId: z.string().uuid(), alasan: z.string().max(200).nullish() }).strict(),
  z.object({ aksi: z.literal("cabut"), siswaId: z.string().uuid(), alasan: z.string().max(200) }).strict(),
  z.object({ aksi: z.literal("massal"), kelasId: z.string().uuid().nullable() }).strict(),
]);

export const POST = rute(async ({ aktor, store, request }) => {
  const body = await bacaJson(request, Skema);
  if (body.aksi === "terbitkan") return jsonOk(await terbitkanKartu(store, aktor, body));
  if (body.aksi === "cabut") return jsonOk(await cabutKartu(store, aktor, body));
  return jsonOk(await terbitkanKartuMassal(store, aktor, body.kelasId));
}, { mutasi: true });
