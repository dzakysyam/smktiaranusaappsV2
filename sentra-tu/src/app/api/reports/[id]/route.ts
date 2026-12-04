import { NextRequest } from "next/server";
import { store } from "@/lib/prisma-store";
import { actor, guard } from "@/lib/request";
import { DomainError } from "@/lib/workflow";
import { toPublicReport, toReportVersionHistory } from "@/lib/public-dto";

/** Riwayat laporan terpilih: versi terbaru di atas, tanpa ID pelaku. */
export async function GET(req: NextRequest, c: { params: Promise<{ id: string }> }) {
  return guard(req, async () => {
    const user = actor(req);
    const id = (await c.params).id;
    const report = await store.getReport(id);
    if (!report) throw new DomainError(404, "Laporan tidak ditemukan");
    return {
      report: toPublicReport(report, user),
      versions: toReportVersionHistory(await store.versions(id)),
    };
  });
}
