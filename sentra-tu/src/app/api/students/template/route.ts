import { NextRequest, NextResponse } from "next/server";
import { actor, respond } from "@/lib/request";
import { buildStudentTemplateCsv, buildStudentTemplateWorkbook } from "@/lib/students";

export async function GET(req: NextRequest) {
  try {
    actor(req);
    const format = (req.nextUrl.searchParams.get("format") ?? "xlsx").toLowerCase();
    if (format === "csv") {
      const csv = buildStudentTemplateCsv();
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": 'attachment; filename="Template-Impor-Murid-SENTRA.csv"',
          "cache-control": "no-store",
        },
      });
    }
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
