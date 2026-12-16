import { NextRequest, NextResponse } from "next/server";
import { parseSessionDetail } from "@/lib/auth";
import { loadReminders, sendFeedbackToHumanis } from "@/lib/report-reminder-server";
import { csrf } from "@/lib/request";

export const dynamic = "force-dynamic";

/** Pengingat laporan & feedback bidang Tata Usaha dari Humanis; hanya untuk petugas yang sudah masuk. */
export async function GET(req: NextRequest) {
  const session = parseSessionDetail(req.cookies.get("tu_session")?.value);
  if (!session) {
    return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401, headers: { "cache-control": "no-store" } });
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

export async function POST(req: NextRequest) {
  try {
    csrf(req);
  } catch {
    return NextResponse.json({ error: "Asal permintaan tidak valid" }, { status: 403 });
  }
  const session = parseSessionDetail(req.cookies.get("tu_session")?.value);
  if (!session) {
    return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401 });
  }
  const raw = (await req.json().catch(() => null)) as { message?: unknown } | null;
  const message = typeof raw?.message === "string" ? raw.message.trim() : "";
  if (message.length < 3 || message.length > 1000) {
    return NextResponse.json({ error: "Tulis feedback minimal 3 karakter." }, { status: 400 });
  }
  const isHead = session.actor.role === "principal" || session.actor.role === "admin";
  const result = await sendFeedbackToHumanis({
    authorName: session.actor.displayName || "Petugas SENTRA TU",
    authorRole: session.actor.role === "principal" ? "Kepala Sekolah" : "Tata Usaha (SENTRA)",
    category: isHead ? "ARAHAN" : "BALASAN",
    message,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error ?? "Gagal mengirim feedback." }, { status: 502 });
  }
  return NextResponse.json({ ok: true }, { status: 201, headers: { "cache-control": "no-store" } });
}
