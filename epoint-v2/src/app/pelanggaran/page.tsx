import Link from "next/link";
import { EpointShell } from "@/components/epoint-shell";
import { ViolationForm } from "@/components/violation-form";
import { requirePageSession } from "@/lib/auth-guard";
import {
  listCategories,
  listRecentViolations,
  listStudents,
} from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function PelanggaranPage({
  searchParams,
}: {
  searchParams: Promise<{ siswaId?: string }>;
}) {
  const session = await requirePageSession("/pelanggaran", "epoint.points.create");
  const params = await searchParams;
  const initialStudentId = Number(params.siswaId) || undefined;

  const [students, categories, recent] = await Promise.all([
    listStudents(),
    listCategories(),
    listRecentViolations(15),
  ]);

  const today = new Date().toISOString().slice(0, 10);

  return (
    <EpointShell
      session={session}
      title="Input Pelanggaran"
      breadcrumb="E-Point V2 / Layanan Kesiswaan / Input Pelanggaran"
    >
      <div className="split-form">
        <ViolationForm
          students={students}
          categories={categories.pelanggaran}
          initialStudentId={initialStudentId}
          defaultDate={today}
        />

        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Riwayat Pelanggaran Terbaru</h2>
              <p className="card-sub">15 pencatatan terakhir lintas kelas</p>
            </div>
          </div>
          {recent.length === 0 ? (
            <div className="empty-state">Belum ada catatan pelanggaran.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Siswa</th>
                    <th>Pelanggaran</th>
                    <th className="num">Poin</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((r) => (
                    <tr key={r.id}>
                      <td>{r.tanggal}</td>
                      <td>
                        <Link href={`/siswa/${r.siswaId}`} style={{ fontWeight: 600 }}>
                          {r.siswaNama}
                        </Link>
                        <div className="card-sub">{r.kelas}</div>
                      </td>
                      <td>
                        <span className="badge badge-neutral" style={{ marginRight: 6 }}>
                          {r.kode}
                        </span>
                        {r.namaPelanggaran}
                      </td>
                      <td className="num">
                        <strong>-{r.poin}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </EpointShell>
  );
}
