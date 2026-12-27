import Link from "next/link";
import { requireWorkspaceActor } from "@/lib/page-guard";
import { toClientActor } from "@/lib/public-dto";
import { isTuHead } from "@/lib/roles";
import { KeuanganPanel } from "@/app/keuangan-panel";
import { AppShell } from "@/app/app-shell";

export const dynamic = "force-dynamic";

export default async function Keuangan() {
  const actor = await requireWorkspaceActor("/keuangan");
  const clientActor = toClientActor(actor);
  const canImport = actor.role === "tu_staff" || isTuHead(actor.role);
  return (
    <AppShell title="Loket pembayaran" actor={clientActor}>
      {canImport ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            marginBottom: "1rem",
            padding: "0.8rem 1rem",
            borderRadius: "var(--radius-lg)",
            border: "1px solid var(--border-strong)",
            background: "var(--surface-primary)",
            boxShadow: "var(--shadow-level-1)",
          }}
        >
          <div style={{ display: "grid", gap: "0.15rem" }}>
            <strong style={{ fontSize: "0.92rem", color: "var(--ink)" }}>
              Impor Data Keuangan Resmi
            </strong>
            <span className="muted" style={{ fontSize: "12.5px" }}>
              Unggah tarif, tagihan, pembayaran, dan saldo awal lewat template XLSX 6-sheet dengan validasi per baris.
            </span>
          </div>
          <Link href="/keuangan/impor" className="button-secondary">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            Impor Data Keuangan (XLSX)
          </Link>
        </div>
      ) : null}
      <KeuanganPanel actor={clientActor} />
    </AppShell>
  );
}
