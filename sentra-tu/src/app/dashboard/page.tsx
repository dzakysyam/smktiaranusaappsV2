import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { parseSession } from "@/lib/auth";
import { store } from "@/lib/prisma-store";
import { AppShell } from "@/app/app-shell";
import { WorkOverview } from "@/app/work-overview";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const actor = parseSession((await cookies()).get("tu_session")?.value);
  if (!actor) redirect("/masuk?returnTo=%2Fdashboard");
  const [letters, reports] = await Promise.all([store.listLetters(), store.listReports()]);
  const updatedAt = `${new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date())} WIB`;
  return (
    <AppShell title="Beranda" actor={actor}>
      <WorkOverview letters={letters} reports={reports} updatedAt={updatedAt} />
    </AppShell>
  );
}
