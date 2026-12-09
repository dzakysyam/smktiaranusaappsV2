import { z } from "zod";
import { bacaJson, jsonOk, param, rute } from "@/lib/api";
import { daftarSiswaDenganKartu, simpanSiswa } from "@/lib/layanan";

export const dynamic = "force-dynamic";

const StatusSiswa = z.enum(["AKTIF", "LULUS", "KELUAR"]);

export const GET = rute(async ({ aktor, store, request }) => {
  const st = StatusSiswa.safeParse(param(request, "status"));
  return jsonOk(
    await daftarSiswaDenganKartu(store, aktor, {
      kelasId: param(request, "kelasId"),
      cari: param(request, "cari")?.slice(0, 60) ?? null,
      status: st.success ? st.data : null,
    }),
  );
});

const Simpan = z
  .object({
    id: z.string().uuid().optional(),
    nis: z.string().min(1, "NIS wajib diisi.").max(25),
    nama: z.string().min(1, "Nama wajib diisi.").max(120),
    jenisKelamin: z.enum(["L", "P"]).nullable(),
    kelasId: z.string().uuid().nullable(),
    status: StatusSiswa,
  })
  .strict();

export const POST = rute(async ({ aktor, store, request }) => {
  const body = await bacaJson(request, Simpan);
  return jsonOk(await simpanSiswa(store, aktor, body));
}, { mutasi: true });
