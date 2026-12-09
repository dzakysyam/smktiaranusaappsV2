import { z } from "zod";
import { bacaJson, jsonOk, rute } from "@/lib/api";
import { kirimUji, simpanJenisNotifikasi, statusNotifikasi } from "@/lib/layanan-kontak";

export const dynamic = "force-dynamic";

export const GET = rute(async ({ aktor, store }) => jsonOk(await statusNotifikasi(store, aktor)));

const Jenis = z
  .object({ MASUK: z.boolean().optional(), TERLAMBAT: z.boolean().optional(), PULANG: z.boolean().optional(), TANPA_KETERANGAN: z.boolean().optional() })
  .strict();

export const PATCH = rute(async ({ aktor, store, request }) => jsonOk(await simpanJenisNotifikasi(store, aktor, await bacaJson(request, Jenis))), { mutasi: true });

const Uji = z.object({ kanal: z.enum(["WA", "EMAIL"]), tujuan: z.string().min(5).max(160) }).strict();

export const POST = rute(async ({ aktor, store, request }) => jsonOk(await kirimUji(store, aktor, await bacaJson(request, Uji))), { mutasi: true });
