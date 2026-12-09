import { NextResponse } from "next/server";
import { z } from "zod";
import type { Aktor } from "@/domain/akses";
import { aktorDariSesi, bolehMasuk } from "./aktor";
import { GalatLayanan } from "./layanan";
import { isSameOriginRequest } from "./session";
import { sessionFromRequest } from "./session-from-request";
import { ambilStore } from "./store";
import type { PrestaStore } from "./store/types";

export const MAKS_BODY_JSON = 64 * 1024;

export function jsonGalat(status: number, kode: string, pesan: string) {
  return NextResponse.json({ error: pesan, kode }, { status, headers: { "cache-control": "no-store" } });
}

export function jsonOk(data: unknown, init?: ResponseInit) {
  return NextResponse.json({ data }, { ...init, headers: { "cache-control": "no-store", ...(init?.headers ?? {}) } });
}

type Konteks = { aktor: Aktor; store: PrestaStore; request: Request };

/**
 * Pembungkus rute API: wajib sesi SSO, tugas Presta dihitung dari database pada setiap permintaan,
 * mutasi wajib asal yang sama, galat layanan dipetakan ke status HTTP.
 */
export function rute(handler: (k: Konteks) => Promise<Response>, opsi: { mutasi?: boolean } = {}) {
  return async (request: Request): Promise<Response> => {
    if (opsi.mutasi && !isSameOriginRequest(request)) {
      return jsonGalat(403, "ASAL_TIDAK_SAH", "Permintaan ditolak karena tidak berasal dari halaman Presta.");
    }
    const sesi = sessionFromRequest(request);
    if (!sesi) return jsonGalat(401, "BELUM_MASUK", "Sesi berakhir. Silakan masuk lagi lewat Humanis Insight.");
    try {
      const store = await ambilStore();
      const aktor = await aktorDariSesi(store, sesi);
      if (!bolehMasuk(aktor)) return jsonGalat(403, "AKSES_DITOLAK", "Akun Anda belum diberi tugas di Presta.");
      return await handler({ aktor, store, request });
    } catch (e) {
      if (e instanceof GalatLayanan) return jsonGalat(e.status, e.kode, e.message);
      if (e instanceof GalatInput) return jsonGalat(400, "INPUT_TIDAK_VALID", e.message);
      console.error("[presta] galat tak terduga", e instanceof Error ? e.message : e);
      return jsonGalat(500, "GALAT_SERVER", "Terjadi galat di server. Coba lagi sebentar.");
    }
  };
}

export class GalatInput extends Error {}

/** Baca JSON dengan batas ukuran lalu validasi dengan skema zod. */
export async function bacaJson<T extends z.ZodType>(request: Request, skema: T): Promise<z.infer<T>> {
  const declared = Number(request.headers.get("content-length") || "0");
  if (declared > MAKS_BODY_JSON) throw new GalatInput("Data terlalu besar.");
  const teks = await request.text();
  if (teks.length > MAKS_BODY_JSON) throw new GalatInput("Data terlalu besar.");
  let raw: unknown;
  try {
    raw = teks ? JSON.parse(teks) : {};
  } catch {
    throw new GalatInput("Format data tidak valid.");
  }
  const hasil = skema.safeParse(raw);
  if (!hasil.success) {
    const pertama = hasil.error.issues[0];
    throw new GalatInput(pertama?.message && !pertama.message.startsWith("Invalid") ? pertama.message : "Data yang dikirim tidak lengkap atau tidak valid.");
  }
  return hasil.data;
}

export function param(request: Request, nama: string): string | null {
  return new URL(request.url).searchParams.get(nama);
}
