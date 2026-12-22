import { requireWorkspaceActor } from "@/lib/page-guard";
import { store } from "@/lib/prisma-store";
import { financeStore } from "@/lib/prisma-finance-store";
import { buildFinanceOverview } from "@/lib/dashboard-model";
import { toClientActor } from "@/lib/public-dto";
import { AppShell } from "@/app/app-shell";
import { WorkOverview } from "@/app/work-overview";
import { ReminderBanner } from "@/app/report-reminder";

export const dynamic = "force-dynamic";

function settled<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === "fulfilled" ? result.value : null;
}

export default async function DashboardPage() {
  const actor = await requireWorkspaceActor("/dashboard");
  // Setiap sumber dibaca terpisah agar satu kegagalan tidak menyembunyikan panel lain.
  const [letters, reports, dates, chargeRows, payments] = await Promise.allSettled([
    store.listLetters(),
    store.listReports(),
    store.activityDates(),
    financeStore.chargesWithPayments(),
    financeStore.paymentTimeline(),
  ]);
  const workOk = letters.status === "fulfilled" && reports.status === "fulfilled";
  const financeOk = chargeRows.status === "fulfilled" && payments.status === "fulfilled";
  const charges = settled(chargeRows);
  const isDemo =
    process.env.NODE_ENV !== "production" &&
    ((charges ?? []).some((c) => c.charge.studentRef.startsWith("DEMO-")) ||
      (settled(letters) ?? []).some((l) => l.id === "11111111-1111-4111-8111-111111111111"));
  const now = new Date();
  const updatedAt = `${new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(now)} WIB`;
  return (
    <AppShell title="Beranda" actor={toClientActor(actor)} isDemo={isDemo}>
      <ReminderBanner />
      <WorkOverview
        letters={settled(letters) ?? []}
        reports={settled(reports) ?? []}
        rowMeta={settled(dates) ?? {}}
        payments={settled(payments) ?? []}
        now={now.toISOString()}
        updatedAt={updatedAt}
        financeSummary={charges ? buildFinanceOverview(charges) : null}
        actorRole={actor.role}
        sources={{
          work: workOk ? "ok" : "error",
          dates: dates.status === "fulfilled" ? "ok" : "error",
          finance: financeOk ? "ok" : "error",
        }}
      />
    </AppShell>
  );
}
