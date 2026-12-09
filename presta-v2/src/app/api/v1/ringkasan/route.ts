import { jsonOk, param, rute } from "@/lib/api";
import { ringkasan } from "@/lib/layanan";

export const dynamic = "force-dynamic";

export const GET = rute(async ({ aktor, store, request }) => jsonOk(await ringkasan(store, aktor, param(request, "tanggal"))));
