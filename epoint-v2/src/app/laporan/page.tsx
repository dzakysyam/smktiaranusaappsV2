import Link from "next/link";
import { EpointShell } from "@/components/epoint-shell";
import { requirePageSession } from "@/lib/auth-guard";
import { hasPermission } from "@/lib/rbac";
import { listClasses, listStudents } from "@/lib/repository";
import { reportFilterSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ jurusan?: string; kelasId?: string; urut?: string }>;
}) {
  const session = await requirePageSession("/laporan", "epoint.reports.read");
  const raw = await searchParams;
  const parsed = reportFilterSchema.safeParse({
    jurusan: raw.jurusan === "MPLB" || raw.jurusan === "TJKT" ? raw.jurusan : "",
    kelasId: raw.kelasId ?? 0,
    urut: raw.urut === "tertinggi" ? "tertinggi" : "terendah",
  });
  const filter = parsed.success
    ? parsed.data
    : { jurusan: "" as const, kelasId: 0, urut: "terendah" as const };

  const [students, classes] = await Promise.all([
    listStudents(filter),
    listClasses(),
  ]);

  const canExport = hasPermission(session.role, "epoint.reports.export");
  const filterQuery = `jurusan=${encodeURIComponent(filter.jurusan)}&kelasId=${filter.kelasId}&urut=${filter.urut}`;
  const exportXlsxUrl = `/api/v1/reports?export=xlsx&${filterQuery}`;
  const exportCsvUrl = `/api/v1/reports?export=csv&${filterQuery}`;

  return (
    <EpointShell
      session={session}
      title="Laporan Rekap Poin"
      breadcrumb="E-Point / Rekapitulasi / Laporan Rekap"
    >
      <section className="card">
        <form className="filter-bar" method="get" action="/laporan">
          <div className="field" style={{ width: 170 }}>
            <label htmlFor="laporan-jurusan">Jurusan</label>
            <select
              id="laporan-jurusan"
              name="jurusan"
              className="select"
              defaultValue={filter.jurusan}
            >
              <option value="">Semua Jurusan</option>
              <option value="MPLB">MPLB</option>
              <option value="TJKT">TJKT</option>
            </select>
          </div>

          <div className="field" style={{ width: 200 }}>
            <label htmlFor="laporan-kelas">Kelas</label>
            <select
              id="laporan-kelas"
              name="kelasId"
              className="select"
              defaultValue={String(filter.kelasId)}
            >
              <option value="0">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.namaKelas} ({c.jurusan})
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ width: 190 }}>
            <label htmlFor="laporan-urut">Urutan Skor</label>
            <select id="laporan-urut" name="urut" className="select" defaultValue={filter.urut}>
              <option value="terendah">Skor Terendah</option>
              <option value="tertinggi">Skor Tertinggi</option>
            </select>
          </div>

          <button type="submit" className="btn-primary">
            Tampilkan Rekap
          </button>

          {canExport && (
            <>
              <a href={exportXlsxUrl} className="btn-primary">
                Unduh Excel (.xlsx)
              </a>
              <a href={exportCsvUrl} className="btn-secondary">
                Unduh CSV
              </a>
            </>
          )}
          <a href="/api/v1/dashboard/export-pptx" className="btn-secondary">
            Unduh PowerPoint (.pptx)
          </a>
        </form>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">Rekapitulasi Skor Poin Siswa ({students.length})</h2>
            <p className="card-sub">
              Rumus: 100 - Poin Pelanggaran + Poin Prestasi (mengikuti config.php E-Point)
            </p>
          </div>
        </div>

        {students.length === 0 ? (
          <div className="empty-state">Tidak ada data siswa untuk filter laporan ini.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>NIS / NISN</th>
                  <th>Nama Lengkap</th>
                  <th>Kelas</th>
                  <th>Jurusan</th>
                  <th className="num">Jml Plg</th>
                  <th className="num">Poin Plg</th>
                  <th className="num">Jml Prs</th>
                  <th className="num">Poin Prs</th>
                  <th className="num">Skor Akhir</th>
                  <th>Predikat</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s, idx) => (
                  <tr key={s.id}>
                    <td>{idx + 1}</td>
                    <td>
                      <strong>{s.nis}</strong>
                      <div className="card-sub">{s.nisn || "-"}</div>
                    </td>
                    <td>
                      <Link href={`/siswa/${s.id}`} style={{ fontWeight: 600 }}>
                        {s.nama}
                      </Link>
                    </td>
                    <td>{s.namaKelas}</td>
                    <td>
                      <span className="badge badge-neutral">{s.jurusan}</span>
                    </td>
                    <td className="num">{s.jumlahPelanggaran}</td>
                    <td className="num">-{s.totalPelanggaran}</td>
                    <td className="num">{s.jumlahPrestasi}</td>
                    <td className="num">+{s.totalPrestasi}</td>
                    <td className="num">
                      <strong>{s.skor}</strong>
                    </td>
                    <td>
                      <span className={`badge badge-${s.predikat.tone}`}>{s.predikat.label}</span>
                    </td>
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
