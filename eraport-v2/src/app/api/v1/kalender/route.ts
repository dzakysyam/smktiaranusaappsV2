import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { tanggalJakarta } from "@/domain/kalender";
import { aktorDariRequest, galat, tanganiGalat } from "@/lib/api";
import { hapusAgendaKalender, kalender, simpanAgendaKalender } from "@/lib/layanan";

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const q = req.nextUrl.searchParams;
  const [ty, tm] = tanggalJakarta(new Date()).split("-").map(Number);
  const tahun = Number(q.get("tahun") ?? ty);
  const bulan = Number(q.get("bulan") ?? tm);
  if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100 || !Number.isInteger(bulan) || bulan < 1 || bulan > 12) {
    return galat(400, "Bulan atau tahun tidak sah.");
  }
  try {
    return NextResponse.json(await kalender(h.store, h.aktor, { tahun, bulan, kategori: q.get("kategori") ?? undefined }));
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function POST(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return galat(400, "Body JSON tidak sah.");
  try {
    const agenda = await simpanAgendaKalender(h.store, h.aktor, {
      judul: String(body.judul ?? ""),
      kategori: String(body.kategori ?? "LAINNYA"),
      mulai: String(body.mulai ?? ""),
      selesai: typeof body.selesai === "string" ? body.selesai : undefined,
      keterangan: typeof body.keterangan === "string" ? body.keterangan : null,
    });
    return NextResponse.json({ agenda }, { status: 201 });
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function PATCH(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.id !== "string" || !body.id.trim()) return galat(400, "ID agenda wajib diisi.");
  try {
    const agenda = await simpanAgendaKalender(h.store, h.aktor, {
      id: body.id,
      judul: String(body.judul ?? ""),
      kategori: String(body.kategori ?? "LAINNYA"),
      mulai: String(body.mulai ?? ""),
      selesai: typeof body.selesai === "string" ? body.selesai : undefined,
      keterangan: typeof body.keterangan === "string" ? body.keterangan : null,
    });
    return NextResponse.json({ agenda });
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function DELETE(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const id = req.nextUrl.searchParams.get("id") ?? "";
  try {
    return NextResponse.json(await hapusAgendaKalender(h.store, h.aktor, id));
  } catch (e) {
    return tanganiGalat(e);
  }
}
