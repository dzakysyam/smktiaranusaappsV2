import { NextRequest, NextResponse } from "next/server";
import { getLastSyncStatus, replayStudentSyncOutbox } from "@/lib/student-sync";
import { isSameOriginRequest, requireApiPermission } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiPermission("epoint.student.read");
  if (!auth.ok) return auth.response;

  const sync = await getLastSyncStatus();
  return NextResponse.json({ sync }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Asal permintaan tidak diizinkan." }, { status: 403 });
  }
  const auth = await requireApiPermission("epoint.student.manage");
  if (!auth.ok) return auth.response;

  const sync = await replayStudentSyncOutbox(auth.session, { force: true });
  return NextResponse.json({ sync });
}
