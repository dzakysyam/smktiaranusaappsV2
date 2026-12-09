import { z } from "zod";
import { bacaJson, jsonGalat, jsonOk, param, rute } from "@/lib/api";
import { buatTautanKontak, cabutTautanKontak } from "@/lib/layanan-kontak";
import { appOrigin } from "@/lib/session";

export const dynamic = "force-dynamic";

const Buat = z.object({ siswaId: z.string().uuid() }).strict();

/** Kode ditaruh di bagian # supaya tidak ikut tercatat di log server atau header Referer. */
export const POST = rute(async ({ aktor, store, request }) => {
  const { siswaId } = await bacaJson(request, Buat);
  const t = await buatTautanKontak(store, aktor, siswaId);
  return jsonOk({ url: `${appOrigin()}/ortu#k=${t.kode}`, kedaluwarsaPada: t.kedaluwarsaPada, maksPakai: t.maksPakai }, { status: 201 });
}, { mutasi: true });

export const DELETE = rute(async ({ aktor, store, request }) => {
  const siswaId = param(request, "siswaId");
  if (!siswaId) return jsonGalat(400, "SISWA_WAJIB", "Parameter siswaId wajib.");
  return jsonOk(await cabutTautanKontak(store, aktor, siswaId));
}, { mutasi: true });
