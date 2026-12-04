import { NextRequest } from "next/server";
import { z } from "zod";
import { loadPeriodFinanceReportFromDb } from "@/lib/prisma-report-loader";
import { store } from "@/lib/prisma-store";
import { actor, guard } from "@/lib/request";
import { createFinanceMonthlyReport, DomainError, isTuHeadRole } from "@/lib/workflow";
import { toPublicReport } from "@/lib/public-dto";

const schema = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) }).strict();

export async function POST(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    if (!isTuHeadRole(user.role)) {
      throw new DomainError(403, "Pengajuan laporan pembiayaan ke Humanis khusus Kepala TU");
    }
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      throw new DomainError(400, "Bulan laporan harus format YYYY-MM");
    }
    const report = await loadPeriodFinanceReportFromDb(user, {
      jenis: "ALL",
      scope: "monthly",
      month: parsed.data.month,
    });
    const created = await createFinanceMonthlyReport(store, user, {
      month: parsed.data.month,
      totals: {
        billed: report.totals.billed,
        received: report.totals.received,
        arrears: report.totals.arrears,
        percentText: report.totals.percentText,
      },
      byJenis: report.byJenis.map(j => ({
        jenis: j.jenis,
        billed: j.billed,
        received: j.received,
        arrears: j.arrears,
        percentText: j.percentText,
      })),
    });
    return toPublicReport(created, user);
  });
}
