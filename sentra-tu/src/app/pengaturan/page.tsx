import { redirect } from "next/navigation";
import { AppShell } from "@/app/app-shell";
import { PengaturanPanel } from "@/app/pengaturan/pengaturan-panel";
import { requireWorkspaceActor } from "@/lib/page-guard";
import { toClientActor } from "@/lib/public-dto";
import { isTuHead } from "@/lib/roles";
import { tariffStore } from "@/lib/prisma-tariff-store";
import { listTariffRules } from "@/lib/tariffs";
import { isDemoModeActive } from "@/lib/ui-labels";

export const dynamic = "force-dynamic";

export default async function PengaturanPage() {
  const actor = await requireWorkspaceActor("/pengaturan");
  if (!isTuHead(actor.role)) {
    redirect("/dashboard");
  }
  const rules = await listTariffRules(tariffStore, actor);
  const serialized = rules.map(r => ({
    ...r,
    berlakuMulai: r.berlakuMulai.toISOString(),
    createdAt: r.createdAt.toISOString(),
  }));

  const clientActor = toClientActor(actor);

  return (
    <AppShell title="Pengaturan tarif dan tagihan" actor={clientActor} isDemoMode={isDemoModeActive()}>
      <PengaturanPanel actor={clientActor} initialTariffs={serialized} />
    </AppShell>
  );
}
