import { z } from "zod";
import { bacaJson, jsonOk, param, rute } from "@/lib/api";
import { buatPengajuan, daftarPengajuan, putuskanPengajuan } from "@/lib/layanan";

export const dynamic = "force-dynamic";

const Status = z.enum(["DIAJUKAN", "DIVERIFIKASI", "DITOLAK"]);

export const GET = rute(async ({ aktor, store, request }) => {
  const s = Status.safeParse(param(request, "status"));
  return jsonOk(await daftarPengajuan(store, aktor, { status: s.success ? s.data : null, tanggal: param(request, "tanggal") }));
});

const Buat = z
  .object({
    siswaId: z.string().uuid("Pilih siswa terlebih dahulu."),
    tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    jenis: z.enum(["IZIN", "SAKIT"]),
    alasan: z.string().max(500),
  })
  .strict();

export const POST = rute(async ({ aktor, store, request }) => {
  const body = await bacaJson(request, Buat);
  return jsonOk(await buatPengajuan(store, aktor, body), { status: 201 });
}, { mutasi: true });

const Putus = z.object({ id: z.string().uuid(), keputusan: z.enum(["SETUJUI", "TOLAK"]), catatan: z.string().max(500).nullish() }).strict();

export const PATCH = rute(async ({ aktor, store, request }) => {
  const body = await bacaJson(request, Putus);
  return jsonOk(await putuskanPengajuan(store, aktor, body));
}, { mutasi: true });
