/** Pembantu rute API: sesi -> aktor, pemetaan galat, dan pemeriksaan asal permintaan. */
import { NextResponse, type NextRequest } from "next/server";
import { peranBolehMasuk, type Aktor } from "@/domain/akses";
import { bangunAktor, GalatLayanan } from "./layanan";
import { parseSessionCookieValue, isSameOriginRequest, SESSION_COOKIE_NAME } from "./session";
import { ambilStore, StoreBelumSiap } from "./store";
import type { ErapStore } from "./store/types";

export function cr003Disetujui(): boolean {
  return process.env.ERAPORT_CR003_DISETUJUI === "1";
}

export function galat(status: number, pesan: string) {
  return NextResponse.json({ error: pesan }, { status });
}

type Hasil = { ok: true; aktor: Aktor; store: ErapStore } | { ok: false; res: NextResponse };

/**
 * Semua rute API memanggil ini. Sesi diverifikasi ulang, role dicek terhadap matriks (CR-003),
 * dan aktor dibangun dari data eRapor terkini (penugasan guru/wali bisa berubah di tengah sesi).
 */
export async function aktorDariRequest(req: NextRequest, opsi: { ubah?: boolean } = {}): Promise<Hasil> {
  if (opsi.ubah && !isSameOriginRequest(req)) return { ok: false, res: galat(403, "Permintaan ditolak karena asal tidak cocok.") };
  const sesi = parseSessionCookieValue(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!sesi) return { ok: false, res: galat(401, "Sesi berakhir. Silakan masuk lagi melalui Humanis Insight.") };
  if (!peranBolehMasuk(sesi.peran, cr003Disetujui())) {
    return { ok: false, res: galat(403, "Peran Anda belum mendapat akses eRapor di Humanis Insight.") };
  }
  try {
    const store = await ambilStore();
    return { ok: true, store, aktor: await bangunAktor(store, sesi) };
  } catch (e) {
    if (e instanceof StoreBelumSiap) return { ok: false, res: galat(503, e.message) };
    throw e;
  }
}

export function tanganiGalat(e: unknown) {
  if (e instanceof GalatLayanan) return galat(e.status, e.message);
  if (e instanceof StoreBelumSiap) return galat(503, e.message);
  console.error("[eraport] galat tak terduga", e instanceof Error ? e.message : e);
  return galat(500, "Terjadi kesalahan pada server eRapor.");
}

export async function bacaJson(req: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const b = await req.json();
    return b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Respons JSON dengan ETag + 304 Not Modified untuk polling realtime ringan. */
export function responDenganEtag(req: NextRequest, tag: string, payload: unknown): NextResponse {
  const etag = `"${tag}"`;
  const headers = { etag, "cache-control": "private, no-cache" };
  if (req.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers });
  }
  return NextResponse.json(payload, { headers });
}
