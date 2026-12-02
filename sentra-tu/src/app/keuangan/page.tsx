import { requireWorkspaceActor } from "@/lib/page-guard";
import { isDemoModeActive } from "@/lib/ui-labels";
import { KeuanganPanel } from "@/app/keuangan-panel";
import { AppShell } from "@/app/app-shell";

export const dynamic = "force-dynamic";

export default async function Keuangan() {
  const actor = await requireWorkspaceActor("/keuangan");
  return (
    <AppShell title="Loket pembayaran" actor={actor} isDemoMode={isDemoModeActive()}>
      <KeuanganPanel actor={actor} />
    </AppShell>
  );
}
