import { AppShell } from "@/app/app-shell";
import { LaporanPembiayaanPanel } from "@/app/laporan/laporan-pembiayaan-panel";
import { Dashboard } from "@/app/ui";
import { requireWorkspaceActor } from "@/lib/page-guard";
import { loadPeriodFinanceReportFromDb, parseReportFilter } from "@/lib/prisma-report-loader";
import { store } from "@/lib/prisma-store";
import { toClientActor, toPublicLetter, toPublicReport } from "@/lib/public-dto";
import { isDemoModeActive } from "@/lib/ui-labels";

export const dynamic = "force-dynamic";

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireWorkspaceActor("/laporan");
  const resolved = await searchParams;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(resolved)) {
    if (typeof v === "string") sp.set(k, v);
  }
  const [initialReport, letters, reports] = await Promise.all([
    loadPeriodFinanceReportFromDb(actor, parseReportFilter(sp)),
    store.listLetters(),
    store.listReports(),
  ]);
  const clientActor = toClientActor(actor);

  return (
    <AppShell title="Laporan pembiayaan" actor={clientActor} isDemoMode={isDemoModeActive()}>
      <div className="module-stack">
        <LaporanPembiayaanPanel actor={actor} initialReport={initialReport} />
        <Dashboard
          actor={clientActor}
          letters={letters.map(l => toPublicLetter(l, actor))}
          reports={reports.map(r => toPublicReport(r, actor))}
          tab="laporan"
        />
      </div>
    </AppShell>
  );
}
