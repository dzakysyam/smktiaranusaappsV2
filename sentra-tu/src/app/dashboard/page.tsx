import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { parseSession } from "@/lib/auth";
import { store } from "@/lib/prisma-store";
import { financeStore } from "@/lib/prisma-finance-store";
import { AppShell } from "@/app/app-shell";
import { WorkOverview, type FinanceOverview } from "@/app/work-overview";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const actor = parseSession((await cookies()).get("tu_session")?.value);
  if (!actor) redirect("/masuk?returnTo=%2Fdashboard");
  const [letters, reports, chargeRows] = await Promise.all([
    store.listLetters(),
    store.listReports(),
    financeStore.chargesWithPayments(),
  ]);
  const financeSummary: FinanceOverview | null = chargeRows.length
    ? {
        totalCharges: chargeRows.length,
        verifiedCount: chargeRows.reduce(
          (sum, row) => sum + row.payments.filter(p => p.status === "VERIFIED").length,
          0,
        ),
        pendingCount: chargeRows.reduce(
          (sum, row) => sum + row.payments.filter(p => p.status === "PENDING").length,
          0,
        ),
      }
    : null;
  const updatedAt = `${new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date())} WIB`;
  return (
    <AppShell title="Beranda" actor={actor}>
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
