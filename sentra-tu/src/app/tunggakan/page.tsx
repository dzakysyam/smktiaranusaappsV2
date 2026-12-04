import { AppShell } from "@/app/app-shell";
import { TunggakanPanel } from "@/app/tunggakan/tunggakan-panel";
import { requireWorkspaceActor } from "@/lib/page-guard";
import { toClientActor } from "@/lib/public-dto";
import { loadAllStudentsArrearsFromDb } from "@/lib/prisma-recap-loader";
import { isDemoModeActive } from "@/lib/ui-labels";

export const dynamic = "force-dynamic";

export default async function TunggakanPage() {
  const actor = await requireWorkspaceActor("/tunggakan");
  const { rows, totals } = await loadAllStudentsArrearsFromDb(actor);

  const clientActor = toClientActor(actor);

  return (
    <AppShell title="Tunggakan" actor={clientActor} isDemoMode={isDemoModeActive()}>
      <TunggakanPanel actor={clientActor} initialRows={rows} initialTotals={totals} />
    </AppShell>
  );
}
