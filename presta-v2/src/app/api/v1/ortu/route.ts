import { z } from "zod";
import { HUBUNGAN } from "@/domain/kontak";
import { bacaJson, GalatInput, jsonGalat, jsonOk } from "@/lib/api";
import { alamatKlien, bolehLewat } from "@/lib/batas-laju";
import { GalatLayanan } from "@/lib/layanan";
import { infoTautan, isiKontakOrangTua } from "@/lib/layanan-kontak";
import { isSameOriginRequest } from "@/lib/session";
import { ambilStore } from "@/lib/store";

export const dynamic = "force-dynamic";

const Info = z.object({ aksi: z.literal("info"), kode: z.string().max(64) }).strict();
const Simpan = z
  .object({
    aksi: z.literal("simpan"),
    kode: z.string().max(64),
    nama: z.string().max(80),
    hubungan: z.enum(HUBUNGAN),
    noWa: z.string().max(24).nullish(),
    email: z.string().max(160).nullish(),
    kirimWa: z.boolean(),
    kirimEmail: z.boolean(),
    setuju: z.boolean(),
  })
  .strict();
const Badan = z.discriminatedUnion("aksi", [Info, Simpan]);

/**
 * Rute publik untuk orang tua (tanpa login). Pengamanan: kode acak 144 bit yang hanya disimpan hash-nya,
 * berlaku 14 hari dan maksimal 3 kali pakai, wajib dari halaman PRESTA sendiri, dan dibatasi 20 permintaan per 10 menit per alamat.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonGalat(403, "ASAL_TIDAK_SAH", "Permintaan ditolak.");
  if (!bolehLewat(`ortu:${alamatKlien(request)}`, 20, 10 * 60_000)) {
    return jsonGalat(429, "TERLALU_SERING", "Terlalu banyak percobaan. Coba lagi 10 menit lagi.");
  }
  try {
    const b = await bacaJson(request, Badan);
    const store = await ambilStore();
    if (b.aksi === "info") return jsonOk(await infoTautan(store, b.kode));
    return jsonOk(await isiKontakOrangTua(store, b.kode, { ...b, noWa: b.noWa ?? null, email: b.email ?? null }), { status: 201 });
  } catch (e) {
    if (e instanceof GalatLayanan) return jsonGalat(e.status, e.kode, e.message);
    if (e instanceof GalatInput) return jsonGalat(400, "INPUT_TIDAK_VALID", e.message);
    console.error("[presta] galat rute orang tua", e instanceof Error ? e.message : e);
    return jsonGalat(500, "GALAT_SERVER", "Terjadi galat di server. Coba lagi sebentar.");
  }
}
