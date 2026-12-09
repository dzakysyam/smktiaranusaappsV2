import { requireWorkspaceActor } from "@/lib/page-guard";
import { toClientActor } from "@/lib/public-dto";
import { KeuanganPanel } from "@/app/keuangan-panel";
import { AppShell } from "@/app/app-shell";

export const dynamic = "force-dynamic";

export default async function Keuangan() {
  const actor = await requireWorkspaceActor("/keuangan");
  const clientActor = toClientActor(actor);
  return (
    <AppShell title="Loket pembayaran" actor={clientActor}>
      <KeuanganPanel actor={clientActor} />
    </AppShell>
  );
}
