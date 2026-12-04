import { requireWorkspaceActor } from "@/lib/page-guard";
import { store } from "@/lib/prisma-store";
import { financeStore } from "@/lib/prisma-finance-store";
import { buildFinanceOverview } from "@/lib/dashboard-model";
import { toClientActor } from "@/lib/public-dto";
import { isDemoModeActive } from "@/lib/ui-labels";
import { AppShell } from "@/app/app-shell";
import { WorkOverview } from "@/app/work-overview";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const actor = await requireWorkspaceActor("/dashboard");
  const [letters, reports, chargeRows] = await Promise.all([
    store.listLetters(),
    store.listReports(),
    financeStore.chargesWithPayments(),
  ]);
  const financeSummary = buildFinanceOverview(chargeRows);
  const updatedAt = `${new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(new Date())} WIB`;
  return (
    <AppShell title="Beranda" actor={toClientActor(actor)} isDemoMode={isDemoModeActive()}>
      <WorkOverview
        letters={letters}
        reports={reports}
        updatedAt={updatedAt}
        financeSummary={financeSummary}
        actorRole={actor.role}
      />
    </AppShell>
  );
}
