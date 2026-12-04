import { AppShell } from "@/app/app-shell";
import { AssignmentManager } from "@/app/master/assignment-manager";
import { listStaffAssignments } from "@/lib/assignments";
import { requireMasterDataActor } from "@/lib/page-guard";
import { toClientActor } from "@/lib/public-dto";
import { isTuHead } from "@/lib/roles";
import { isDemoModeActive } from "@/lib/ui-labels";

export const dynamic = "force-dynamic";

const pendingDecisions = [
  {
    item: "Daftar besaran tarif resmi tahun ajaran 2026/2027",
    status: "Menunggu keputusan sekolah",
  },
  {
    item: "Format nomor surat keluar dan kode klasifikasi arsip resmi",
    status: "Menunggu keputusan sekolah",
  },
  {
    item: "Penetapan resmi pemegang tugas Kepala TU dan Staff TU",
    status: "Menunggu keputusan sekolah",
  },
  {
    item: "Jadwal batas laporan bulanan serta masa simpan arsip",
    status: "Menunggu keputusan sekolah",
  },
];

export default async function MasterPage() {
  const actor = await requireMasterDataActor();
  const assignments = await listStaffAssignments();
  const isAdmin = actor.role === "admin";
  const canEdit = isAdmin || isTuHead(actor.role);
  const serialized = assignments.map(row => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
  }));

  return (
    <AppShell title="Data master" actor={toClientActor(actor)} isDemoMode={isDemoModeActive()}>
      <div className="module-stack">
        <div className="page-head">
          <div>
            <h1>Data master</h1>
            <p className="sub-meta-line">
              {isAdmin
                ? "Kelola penugasan Kepala TU tanpa akses ke transaksi loket harian"
                : canEdit
                  ? "Tetapkan atau nonaktifkan pemegang tugas Kepala TU"
                  : "Ringkasan penugasan Kepala TU dalam mode baca"}
            </p>
          </div>
        </div>

        <section className="card">
          <div className="card-head">
            <div>
              <h2>Penugasan Kepala TU</h2>
              <p className="sub-meta-line">{assignments.length} penugasan tercatat</p>
            </div>
          </div>
          <AssignmentManager initialRows={serialized} canEdit={canEdit} />
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Ketentuan yang menunggu keputusan sekolah</h2>
            <span className="badge badge-warning">Belum disahkan</span>
          </div>
          <ul className="audit-list">
            {pendingDecisions.map(row => (
              <li key={row.item}>
                <strong>{row.item}</strong> ({row.status})
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AppShell>
  );
}
