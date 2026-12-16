import { AppShell } from "@/app/app-shell";
import { SentraSettingsStack } from "@/app/pengaturan/pengaturan-stack";
import { requireWorkspaceActor } from "@/lib/page-guard";
import { toClientActor } from "@/lib/public-dto";
import { isTuHead } from "@/lib/roles";
import { tariffStore } from "@/lib/prisma-tariff-store";
import { listTariffRules } from "@/lib/tariffs";

export const dynamic = "force-dynamic";

export default async function PengaturanPage() {
  const actor = await requireWorkspaceActor("/pengaturan");
  const canManageTariffs = isTuHead(actor.role) || actor.role === "principal";
  const rules = canManageTariffs ? await listTariffRules(tariffStore, actor) : [];
  const serialized = rules.map((r) => ({
    ...r,
    berlakuMulai: r.berlakuMulai.toISOString(),
    createdAt: r.createdAt.toISOString(),
  }));

  const clientActor = toClientActor(actor);

  return (
    <AppShell title="Pengaturan" actor={clientActor}>
      <SentraSettingsStack
        actor={clientActor}
        canManageTariffs={canManageTariffs}
        initialTariffs={serialized}
      />
    </AppShell>
  );
}
