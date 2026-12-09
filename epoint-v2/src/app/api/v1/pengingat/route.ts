import { NextResponse } from "next/server";
import { loadReminders } from "@/lib/report-reminder-server";
import { sessionFromRequest } from "@/lib/session-from-request";

export const dynamic = "force-dynamic";

/** Pengingat laporan bidang Kesiswaan dari Humanis; hanya untuk petugas yang sudah masuk. */
export async function GET(request: Request) {
  if (!sessionFromRequest(request)) {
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
