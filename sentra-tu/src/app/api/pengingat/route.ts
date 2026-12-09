import { NextRequest, NextResponse } from "next/server";
import { parseSessionDetail } from "@/lib/auth";
import { loadReminders } from "@/lib/report-reminder-server";

export const dynamic = "force-dynamic";

/** Pengingat laporan bidang Tata Usaha dari Humanis; hanya untuk petugas yang sudah masuk. */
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
