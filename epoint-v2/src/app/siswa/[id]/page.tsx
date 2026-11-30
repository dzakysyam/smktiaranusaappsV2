import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteRecordButton } from "@/components/delete-record-button";
import { EpointShell } from "@/components/epoint-shell";
import { requirePageSession } from "@/lib/auth-guard";
import { hasPermission } from "@/lib/rbac";
import { getStudentDetail } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function SiswaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);
  const session = await requirePageSession(`/siswa/${id}`, "epoint.student.read");
  if (!Number.isInteger(numericId) || numericId <= 0) {
    notFound();
  }

  const detail = await getStudentDetail(numericId);
  if (!detail) {
    notFound();
  }

  const canCreate = hasPermission(session.role, "epoint.points.create");
  const canDelete = hasPermission(session.role, "epoint.points.delete");

  return (
    <EpointShell
      session={session}
      title={detail.student.nama}
      breadcrumb={`E-Point V2 / Data Siswa / ${detail.student.nis}`}
    >
      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">
              {detail.student.nama} ({detail.student.namaKelas})
            </h2>
            <p className="card-sub">
              NIS: {detail.student.nis} · NISN: {detail.student.nisn || "-"} · Jurusan:{" "}
              {detail.student.jurusan} · Wali Kelas: {detail.waliKelas}
            </p>
          </div>
          <div className="filter-bar">
            <span className={`badge badge-${detail.student.predikat.tone}`}>
              Skor {detail.student.skor} · {detail.student.predikat.label}
            </span>
            {canCreate && (
              <>
                <Link
                  href={`/pelanggaran?siswaId=${detail.student.id}`}
                  className="btn-primary"
                >
                  Catat Pelanggaran
                </Link>
                <Link
                  href={`/prestasi?siswaId=${detail.student.id}`}
                  className="btn-secondary"
                >
                  Catat Prestasi
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="kpi-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
          <div className="card" style={{ background: "var(--bg-page)" }}>
            <span className="kpi-label">Total Pelanggaran</span>
            <div className="kpi-value">-{detail.student.totalPelanggaran}</div>
            <span className="kpi-sub">{detail.student.jumlahPelanggaran} catatan</span>
          </div>
          <div className="card" style={{ background: "var(--bg-page)" }}>
            <span className="kpi-label">Total Prestasi</span>
            <div className="kpi-value">+{detail.student.totalPrestasi}</div>
            <span className="kpi-sub">{detail.student.jumlahPrestasi} catatan</span>
          </div>
          <div className="card" style={{ background: "var(--bg-page)" }}>
            <span className="kpi-label">Skor Akhir (Basis 100)</span>
            <div className="kpi-value">{detail.student.skor}</div>
            <span className="kpi-sub">Predikat: {detail.student.predikat.label}</span>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">Riwayat Pelanggaran &amp; Prestasi ({detail.history.length})</h2>
            <p className="card-sub">
              Penghapusan catatan hanya diizinkan bagi Administrator dan Guru BK melalui audit server
            </p>
          </div>
          <Link href="/siswa" className="btn-secondary">
            Kembali ke Daftar Siswa
          </Link>
        </div>

        {detail.history.length === 0 ? (
          <div className="empty-state">Belum ada riwayat poin untuk siswa ini.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Jenis</th>
                  <th>Kategori</th>
                  <th>Keterangan</th>
                  <th>Petugas</th>
                  <th className="num">Poin</th>
                  {canDelete && <th>Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {detail.history.map((item) => (
                  <tr key={`${item.jenis}-${item.id}`}>
                    <td>{item.tanggal}</td>
                    <td>
                      <span
                        className={`badge ${item.jenis === "pelanggaran" ? "badge-danger" : "badge-success"}`}
                      >
                        {item.jenis === "pelanggaran" ? "Pelanggaran" : "Prestasi"}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-neutral" style={{ marginRight: 6 }}>
                        {item.kode}
                      </span>
                      {item.judul}
                      <div className="card-sub">Tingkat: {item.tingkat}</div>
                    </td>
                    <td>{item.keterangan || "-"}</td>
                    <td>{item.petugasNama}</td>
                    <td className="num">
                      <strong>
                        {item.jenis === "pelanggaran" ? `-${item.poin}` : `+${item.poin}`}
                      </strong>
                    </td>
                    {canDelete && (
                      <td>
                        <DeleteRecordButton jenis={item.jenis} recordId={item.id} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </EpointShell>
  );
}
