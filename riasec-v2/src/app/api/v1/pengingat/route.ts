import { NextResponse } from "next/server";
import { loadReminders, sendFeedbackToHumanis } from "@/lib/humanis-integration";
import { getSession, isSameOriginRequest } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401 });
  }
  const data = await loadReminders();
  return NextResponse.json(data, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak cocok" }, { status: 403 });
  }
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi diperlukan" }, { status: 401 });
  }
  const raw = (await request.json().catch(() => null)) as { message?: unknown } | null;
  const message = typeof raw?.message === "string" ? raw.message.trim() : "";
  if (message.length < 3 || message.length > 1000) {
    return NextResponse.json({ error: "Tulis feedback minimal 3 karakter." }, { status: 400 });
  }
  const isHead = session.role === "KEPALA_SEKOLAH" || session.role === "ADMIN_IT";
  const result = await sendFeedbackToHumanis({
    authorName: session.name || "Tim BK RIASEC",
    authorRole: isHead ? "Kepala Sekolah" : "Guru BK RIASEC",
    category: isHead ? "ARAHAN" : "BALASAN",
    message,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error ?? "Gagal mengirim feedback." }, { status: 502 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
