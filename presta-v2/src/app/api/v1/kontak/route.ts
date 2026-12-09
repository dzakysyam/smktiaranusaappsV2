import { z } from "zod";
import { HUBUNGAN } from "@/domain/kontak";
import { bacaJson, jsonGalat, jsonOk, param, rute } from "@/lib/api";
import { hapusKontak, kontakSiswa, simpanKontakPetugas } from "@/lib/layanan-kontak";

export const dynamic = "force-dynamic";

export const GET = rute(async ({ aktor, store, request }) => {
  const siswaId = param(request, "siswaId");
  if (!siswaId) return jsonGalat(400, "SISWA_WAJIB", "Parameter siswaId wajib.");
  return jsonOk(await kontakSiswa(store, aktor, siswaId));
});

const Simpan = z
  .object({
    id: z.string().uuid().nullish(),
    siswaId: z.string().uuid(),
    nama: z.string().max(80),
    hubungan: z.enum(HUBUNGAN),
    noWa: z.string().max(24).nullish(),
    email: z.string().max(160).nullish(),
    kirimWa: z.boolean(),
    kirimEmail: z.boolean(),
    persetujuan: z.boolean(),
  })
  .strict();

export const POST = rute(async ({ aktor, store, request }) => {
  const b = await bacaJson(request, Simpan);
  return jsonOk(await simpanKontakPetugas(store, aktor, { ...b, noWa: b.noWa ?? null, email: b.email ?? null }), { status: 201 });
}, { mutasi: true });

export const DELETE = rute(async ({ aktor, store, request }) => {
  const id = param(request, "id");
  if (!id) return jsonGalat(400, "ID_WAJIB", "Parameter id wajib.");
  await hapusKontak(store, aktor, id);
  return jsonOk({ dihapus: true });
}, { mutasi: true });
