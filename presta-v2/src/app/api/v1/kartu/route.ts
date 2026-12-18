import QRCode from "qrcode";
import { z } from "zod";
import { bacaJson, jsonGalat, jsonOk, param, rute } from "@/lib/api";
import { cabutKartu, kartuUntukCetak, terbitkanKartu, terbitkanKartuMassal } from "@/lib/layanan";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function buatQrSvg(isi: string) {
  return QRCode.toString(isi, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#0f2547", light: "#ffffff" } });
}

export const GET = rute(async ({ aktor, store, request }) => {
  const siswaId = param(request, "siswaId");
  if (!siswaId || !z.string().uuid().safeParse(siswaId).success) {
    return jsonGalat(400, "INPUT_TIDAK_VALID", "siswaId tidak valid.");
  }
  const daftar = await kartuUntukCetak(store, aktor, { siswaId });
  const item = daftar[0];
  if (!item) return jsonGalat(404, "SISWA_TIDAK_ADA", "Siswa tidak ditemukan atau di luar cakupan Anda.");
  const svg = item.isi ? await buatQrSvg(item.isi) : null;
  return jsonOk({ ...item, isi: undefined, ada: Boolean(svg), svg });
});

const Skema = z.discriminatedUnion("aksi", [
  z.object({ aksi: z.literal("terbitkan"), siswaId: z.string().uuid(), alasan: z.string().max(200).nullish() }).strict(),
  z.object({ aksi: z.literal("cabut"), siswaId: z.string().uuid(), alasan: z.string().max(200) }).strict(),
  z.object({ aksi: z.literal("massal"), kelasId: z.string().uuid().nullable() }).strict(),
]);

export const POST = rute(async ({ aktor, store, request }) => {
  const body = await bacaJson(request, Skema);
  if (body.aksi === "terbitkan") {
    const hasil = await terbitkanKartu(store, aktor, body);
    const cetak = (await kartuUntukCetak(store, aktor, { siswaId: body.siswaId }))[0];
    const svg = cetak?.isi ? await buatQrSvg(cetak.isi) : null;
    return jsonOk({ ...hasil, nama: cetak?.nama ?? null, nis: cetak?.nis ?? null, kelas: cetak?.kelas ?? null, svg });
  }
  if (body.aksi === "cabut") return jsonOk(await cabutKartu(store, aktor, body));
  return jsonOk(await terbitkanKartuMassal(store, aktor, body.kelasId));
}, { mutasi: true });
