import { requireWorkspaceActor } from "@/lib/page-guard";
import { toClientActor, toPublicLetter, toPublicReport } from "@/lib/public-dto";
import { store } from "@/lib/prisma-store";
import { Dashboard } from "@/app/ui";
import { AppShell } from "@/app/app-shell";

export const dynamic = "force-dynamic";

export default async function Surat() {
  const actor = await requireWorkspaceActor("/surat");
  const [letters, reports] = await Promise.all([store.listLetters(), store.listReports()]);
  const clientActor = toClientActor(actor);
  return (
    <AppShell title="Surat keluar" actor={clientActor}>
      <Dashboard
        actor={clientActor}
        letters={letters.map(l => toPublicLetter(l, actor))}
        reports={reports.map(r => toPublicReport(r, actor))}
        tab="surat"
      />
    </AppShell>
  );
}
