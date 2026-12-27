import { NextRequest, NextResponse } from "next/server";
import { buildFinanceTemplateWorkbook } from "@/lib/finance-import";
import { actor, respond } from "@/lib/request";
import { isTuHeadRole } from "@/lib/workflow";

export async function GET(req: NextRequest) {
  try {
    const user = actor(req);
    const allowed = user.role === "principal" || user.role === "tu_staff" || isTuHeadRole(user.role);
    if (!allowed) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }
    const buf = await buildFinanceTemplateWorkbook();
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": 'attachment; filename="Template-Impor-Keuangan-SENTRA.xlsx"',
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    return respond(e);
  }
}
