import { NextResponse } from "next/server";
import { ambilStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Cek kesehatan untuk reverse proxy / Docker. Tidak membuka data apa pun. */
export async function GET() {
  try {
    const store = await ambilStore();
    await store.daftarJadwal();
    return NextResponse.json({ status: "ok", layanan: "presta-v2", waktu: new Date().toISOString() }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ status: "gangguan", layanan: "presta-v2" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
