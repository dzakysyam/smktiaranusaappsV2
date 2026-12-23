import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { punyaIzin } from "@/domain/akses";
import { aktorDariRequest, bacaJson, galat, tanganiGalat } from "@/lib/api";
import { sinkronSiswaDariMaster } from "@/lib/layanan";
import { ambilStore } from "@/lib/store";
import type { SinkronSiswaItem } from "@/lib/store/types";

function bearerCocok(req: NextRequest): boolean {
  const secret = process.env.ERAPORT_SYNC_SECRET?.trim() ?? "";
  if (!secret) return false;
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Endpoint sinkronisasi data siswa lintas portal (E-Point -> eRapor).
 * Menerima Bearer ERAPORT_SYNC_SECRET (layanan-ke-layanan) atau sesi ADMIN_IT / KEPALA_SEKOLAH.
 */
export async function POST(req: NextRequest) {
  const serviceOk = bearerCocok(req);
  let store;
  if (serviceOk) {
    try {
      store = await ambilStore();
    } catch (e) {
      return tanganiGalat(e);
    }
  } else {
    const h = await aktorDariRequest(req, { ubah: true });
    if (!h.ok) return h.res;
    if (!punyaIzin(h.aktor, "kelas:kelola")) return galat(403, "Akses ditolak untuk menyinkronkan siswa.");
    store = h.store;
  }

  const body = await bacaJson(req);
  if (!body || !Array.isArray(body.students)) return galat(400, "Payload harus berisi array students.");
  if (body.students.length > 2500) return galat(400, "Maksimal 2500 baris siswa per permintaan sinkronisasi.");

  const items: SinkronSiswaItem[] = body.students.map((raw) => {
    const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const rawStatus = typeof r.status === "string" ? r.status.trim().toUpperCase() : "AKTIF";
    const status: SinkronSiswaItem["status"] =
      rawStatus === "AKTIF" || rawStatus === "PINDAH" || rawStatus === "NONAKTIF" || rawStatus === "LULUS" || rawStatus === "KELUAR"
        ? rawStatus
        : "AKTIF";
    return {
      ...(typeof r.eventId === "string" && r.eventId.trim() ? { eventId: r.eventId.trim() } : {}),
      ...(typeof r.sequence === "number" && Number.isFinite(r.sequence) ? { sequence: r.sequence } : {}),
      ...(typeof r.previousNis === "string" && r.previousNis.trim() ? { previousNis: r.previousNis.trim() } : {}),
      nis: typeof r.nis === "string" ? r.nis : "",
      nisn: typeof r.nisn === "string" ? r.nisn : null,
      nama: typeof r.nama === "string" ? r.nama : "",
      namaKelas: typeof r.namaKelas === "string" ? r.namaKelas : typeof r.kelas === "string" ? r.kelas : "",
      status,
    };
  });

  try {
    const hasil = await sinkronSiswaDariMaster(store, items);
    return NextResponse.json(hasil);
  } catch (e) {
    return tanganiGalat(e);
  }
}
