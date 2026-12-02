import { requireWorkspaceActor } from "@/lib/page-guard";
import { isDemoModeActive } from "@/lib/ui-labels";
import { store } from "@/lib/prisma-store";
import { Dashboard } from "@/app/ui";
import { AppShell } from "@/app/app-shell";

export const dynamic = "force-dynamic";

export default async function Surat() {
  const actor = await requireWorkspaceActor("/surat");
  return (
    <AppShell title="Surat keluar" actor={actor} isDemoMode={isDemoModeActive()}>
      <Dashboard
        actor={actor}
        letters={await store.listLetters()}
        reports={await store.listReports()}
        tab="surat"
      />
    </AppShell>
  );
}
