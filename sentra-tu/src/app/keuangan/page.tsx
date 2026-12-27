import Link from "next/link";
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
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "0.75rem" }}>
        <Link href="/keuangan/impor" className="btn btn-secondary">
          Impor Data Keuangan (XLSX)
        </Link>
      </div>
      <KeuanganPanel actor={clientActor} />
    </AppShell>
  );
}
