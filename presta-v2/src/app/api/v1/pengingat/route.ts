import { NextResponse } from "next/server";
import { loadReminders, sendFeedbackToHumanis } from "@/lib/report-reminder-server";
import { isSameOriginRequest } from "@/lib/session";
import { sessionFromRequest } from "@/lib/session-from-request";

export const dynamic = "force-dynamic";

/** Pengingat laporan & feedback bidang Kesiswaan (Presta) dari Humanis; hanya untuk petugas yang sudah masuk. */
export async function GET(request: Request) {
  const sesi = sessionFromRequest(request);
  if (!sesi) {
    return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  if (sesi.roles.includes("SISWA")) {
    return NextResponse.json({ configured: true, items: [], generatedAt: null }, { headers: { "cache-control": "no-store" } });
  }
  try {
    return NextResponse.json(await loadReminders(), { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json(
      { configured: true, items: [], generatedAt: null, error: "Humanis Insight belum bisa dihubungi" },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak cocok" }, { status: 403 });
  }
  const sesi = sessionFromRequest(request);
  if (!sesi || sesi.roles.includes("SISWA")) {
    return NextResponse.json({ error: "Sesi staf diperlukan" }, { status: 401 });
  }
  const raw = (await request.json().catch(() => null)) as { message?: unknown } | null;
  const message = typeof raw?.message === "string" ? raw.message.trim() : "";
  if (message.length < 3 || message.length > 1000) {
    return NextResponse.json({ error: "Tulis feedback minimal 3 karakter." }, { status: 400 });
  }
  const isHead = sesi.roles.includes("KEPALA_SEKOLAH") || sesi.roles.includes("ADMIN_IT");
  const result = await sendFeedbackToHumanis({
    authorName: sesi.name || "Petugas PRESTA",
    authorRole: isHead ? "Kepala Sekolah" : "Tim Presensi (PRESTA)",
    category: isHead ? "ARAHAN" : "BALASAN",
    message,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error ?? "Gagal mengirim feedback." }, { status: 502 });
  }
  return NextResponse.json({ ok: true }, { status: 201, headers: { "cache-control": "no-store" } });
}
