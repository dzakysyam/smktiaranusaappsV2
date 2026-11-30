import Link from "next/link";
import { EpointShell } from "@/components/epoint-shell";
import { requirePageSession } from "@/lib/auth-guard";
import { listClasses, listStudents } from "@/lib/repository";
import { studentFilterSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function SiswaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; jurusan?: string; kelasId?: string }>;
}) {
  const session = await requirePageSession("/siswa", "epoint.student.read");
  const raw = await searchParams;
  const parsed = studentFilterSchema.safeParse({
    q: raw.q ?? "",
    jurusan: raw.jurusan === "MPLB" || raw.jurusan === "TJKT" ? raw.jurusan : "",
    kelasId: raw.kelasId ?? 0,
  });
  const filter = parsed.success ? parsed.data : { q: "", jurusan: "" as const, kelasId: 0 };

  const [students, classes] = await Promise.all([
    listStudents(filter),
    listClasses(),
  ]);

  return (
    <EpointShell
      session={session}
      title="Data Siswa"
      breadcrumb="E-Point V2 / Layanan Kesiswaan / Data Siswa"
    >
      <section className="card">
        <form className="filter-bar" method="get" action="/siswa">
          <div className="field" style={{ flex: "1 1 220px" }}>
            <label htmlFor="q">Cari Nama / NIS / NISN</label>
            <input
              id="q"
              name="q"
              type="search"
              className="input"
              defaultValue={filter.q}
              placeholder="Contoh: DEMO-2026-002 atau Peserta Didik"
            />
          </div>

          <div className="field" style={{ width: 170 }}>
            <label htmlFor="jurusan">Jurusan</label>
            <select id="jurusan" name="jurusan" className="select" defaultValue={filter.jurusan}>
              <option value="">Semua Jurusan</option>
              <option value="MPLB">MPLB</option>
              <option value="TJKT">TJKT</option>
            </select>
          </div>

          <div className="field" style={{ width: 200 }}>
            <label htmlFor="kelasId">Kelas</label>
            <select
              id="kelasId"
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

          <button type="submit" className="btn-primary">
            Terapkan Filter
          </button>
          <Link href="/siswa" className="btn-secondary">
            Atur Ulang
          </Link>
        </form>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="card-title">Daftar Siswa Aktif ({students.length})</h2>
            <p className="card-sub">Klik nama siswa untuk meninjau riwayat pelanggaran dan prestasi lengkap</p>
          </div>
        </div>

        {students.length === 0 ? (
          <div className="empty-state">Tidak ada siswa yang sesuai dengan filter pencarian.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>NIS / NISN</th>
                  <th>Nama Lengkap</th>
                  <th>Kelas</th>
                  <th>Jurusan</th>
                  <th className="num">Pelanggaran</th>
                  <th className="num">Prestasi</th>
                  <th className="num">Skor Akhir</th>
                  <th>Predikat</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.nis}</strong>
                      <div className="card-sub">{s.nisn || "-"}</div>
                    </td>
                    <td>{s.nama}</td>
                    <td>{s.namaKelas}</td>
                    <td>
                      <span className="badge badge-neutral">{s.jurusan}</span>
                    </td>
                    <td className="num">
                      -{s.totalPelanggaran} ({s.jumlahPelanggaran}x)
                    </td>
                    <td className="num">
                      +{s.totalPrestasi} ({s.jumlahPrestasi}x)
                    </td>
                    <td className="num">
                      <strong>{s.skor}</strong>
                    </td>
                    <td>
                      <span className={`badge badge-${s.predikat.tone}`}>{s.predikat.label}</span>
                    </td>
                    <td>
                      <Link href={`/siswa/${s.id}`} className="btn-secondary">
                        Riwayat
                      </Link>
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
