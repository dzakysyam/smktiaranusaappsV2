import { requireWorkspaceActor } from "@/lib/page-guard";
import { toClientActor } from "@/lib/public-dto";
import { AppShell } from "@/app/app-shell";
import { FinanceImportClient } from "./finance-import-client";

export const dynamic = "force-dynamic";

export default async function FinanceImportPage() {
  const actor = await requireWorkspaceActor("/keuangan");
  return (
    <AppShell title="Impor Data Keuangan" actor={toClientActor(actor)}>
      <FinanceImportClient />
    </AppShell>
  );
}
