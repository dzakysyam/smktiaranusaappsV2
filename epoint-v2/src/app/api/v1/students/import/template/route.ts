import { NextRequest, NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/session";
import { buildTemplateCsv, buildTemplateXlsx } from "@/lib/student-import";

export async function GET(request: NextRequest) {
  const auth = await requireApiPermission("epoint.student.import");
  if (!auth.ok) return auth.response;

  const format = (request.nextUrl.searchParams.get("format") || "csv").toLowerCase();
  if (format === "xlsx") {
    const buf = await buildTemplateXlsx();
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": 'attachment; filename="template-impor-siswa-epoint.xlsx"',
        "cache-control": "no-store",
      },
    });
  }

  return new NextResponse(buildTemplateCsv(), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="template-impor-siswa-epoint.csv"',
      "cache-control": "no-store",
    },
  });
}
