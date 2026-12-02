import { NextRequest } from "next/server";
import { loadPeriodFinanceReportFromDb, parseReportFilter } from "@/lib/prisma-report-loader";
import { actor, guard } from "@/lib/request";

export async function GET(req: NextRequest) {
  return guard(req, async () =>
    loadPeriodFinanceReportFromDb(actor(req), parseReportFilter(req.nextUrl.searchParams)),
  );
}
