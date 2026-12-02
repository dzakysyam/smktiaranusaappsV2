import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  buildArrearsExcel,
  buildPeriodReportExcel,
  buildSingleStudentExcel,
} from "@/lib/excel-export";
import {
  loadAllStudentsArrearsFromDb,
  loadStudentRecapFromDb,
} from "@/lib/prisma-recap-loader";
import { loadPeriodFinanceReportFromDb, parseReportFilter } from "@/lib/prisma-report-loader";
import { actor, respond } from "@/lib/request";
import type { PembiayaanJenis } from "@/lib/tariffs";
import { DomainError } from "@/lib/workflow";

function stampWibNow(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).formatToParts(new Date());
  const g = (t: string) => parts.find(p => p.type === t)?.value ?? "00";
  return `${g("year")}${g("month")}${g("day")}-${g("hour")}${g("minute")}`;
}

export async function GET(req: NextRequest) {
  try {
    const user = actor(req);
    const sp = req.nextUrl.searchParams;
    const scope = sp.get("scope") ?? "report";
    let filename = "Laporan-SENTRA.xlsx";
    let buffer: Buffer;

    if (scope === "arrears") {
      const jenisRaw = sp.get("jenis");
      const data = await loadAllStudentsArrearsFromDb(user, {
        jenis:
          jenisRaw === "PANGKAL" || jenisRaw === "SPP" || jenisRaw === "KEGIATAN"
            ? (jenisRaw as PembiayaanJenis)
            : undefined,
        tahunAjaran: sp.get("tahunAjaran") ?? undefined,
      });
      const built = await buildArrearsExcel(data.rows, user.subject);
      filename = built.filename;
      buffer = built.buffer;
    } else if (scope === "student") {
      const studentId = sp.get("studentId");
      if (!studentId) throw new DomainError(400, "studentId wajib diisi");
      const { recap } = await loadStudentRecapFromDb(user, studentId);
      const built = await buildSingleStudentExcel(recap, user.subject);
      filename = built.filename;
      buffer = built.buffer;
    } else {
      const report = await loadPeriodFinanceReportFromDb(user, parseReportFilter(sp));
      buffer = await buildPeriodReportExcel(report, user.subject);
      filename = `${report.fileSlug}_${stampWibNow()}.xlsx`;
    }

    await prisma.financeAudit.create({
      data: {
        targetId: filename,
        action: "EXCEL_EXPORTED",
        actorId: user.subject,
      },
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="${filename}"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    return respond(e);
  }
}
