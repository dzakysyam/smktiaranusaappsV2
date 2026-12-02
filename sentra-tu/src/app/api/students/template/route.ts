import { NextRequest, NextResponse } from "next/server";
import { actor, respond } from "@/lib/request";
import { buildStudentTemplateWorkbook } from "@/lib/students";

export async function GET(req: NextRequest) {
  try {
    actor(req);
    const buf = await buildStudentTemplateWorkbook();
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": 'attachment; filename="Template-Impor-Murid-SENTRA.xlsx"',
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    return respond(e);
  }
}
