import { jsonOk, param, rute } from "@/lib/api";
import { analitik } from "@/lib/layanan-analitik";

export const dynamic = "force-dynamic";

export const GET = rute(async ({ aktor, store, request }) => {
  const hasil = await analitik(store, aktor, {
    dari: param(request, "dari") ?? "",
    sampai: param(request, "sampai") ?? "",
    kelasId: param(request, "kelasId"),
  });
  return jsonOk(hasil);
});
