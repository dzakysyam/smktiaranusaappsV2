import Link from "next/link";
import { EpointLandingPage } from "@/components/epoint-landing";
import { EpointShell } from "@/components/epoint-shell";
import { ReminderBanner } from "@/components/report-reminder";
import ActivityRibbon from "@/components/bits/activity-ribbon";
import { readOidcConfig } from "@/lib/oidc";
import { hasPermission } from "@/lib/rbac";
import { getDashboardData } from "@/lib/repository";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const session = await getSession();
  if (!session) {
    const oidc = readOidcConfig();
    const humanisPortalUrl = (oidc?.issuer || "https://humanis-insight-smktn.vercel.app").replace(/\/$/, "");
    return <EpointLandingPage humanisPortalUrl={humanisPortalUrl} oidcConfigured={Boolean(oidc)} />;
  }
  if (!hasPermission(session.role, "epoint.read")) {
    const oidc = readOidcConfig();
    const humanisPortalUrl = (oidc?.issuer || "https://humanis-insight-smktn.vercel.app").replace(/\/$/, "");
    return <EpointLandingPage humanisPortalUrl={humanisPortalUrl} oidcConfigured={Boolean(oidc)} />;
  }
  const data = await getDashboardData();
  const params = await searchParams;
  const canCreate = hasPermission(session.role, "epoint.points.create");
  const maxSeverity = Math.max(
    1,
    data.breakdown.ringan,
    data.breakdown.sedang,
    data.breakdown.berat,
  );
  const maxJurusan = Math.max(1, data.breakdown.mplbKasus, data.breakdown.tjktKasus);

  return (
    <EpointShell
      session={session}
      title="Dashboard Utama"
      breadcrumb="E-Point / Ikhtisar"
      isDemo={data.isDemo}
    >
      <ReminderBanner />
      {params.denied === "1" && (
        <div className="notice-banner is-danger" role="alert">
          Akses ditolak: peran Anda hanya memiliki kewenangan pemantauan pada halaman tersebut.
        </div>
      )}

      {!canCreate && (
        <div className="notice-banner is-warning" role="status">
          Mode pemantauan aktif: peran Anda dapat meninjau seluruh statistik poin, riwayat siswa, serta mengunduh ringkasan presentasi dan laporan rekap.
        </div>
      )}

      <section className="kpi-grid" aria-label="Ringkasan statistik E-Point">
        <article className="card kpi-card">
          <span className="kpi-label">Siswa Aktif Terpantau</span>
          <span className="kpi-value">{data.kpi.totalSiswaAktif}</span>
          <span className="kpi-sub">Skor awal baku: 100 poin</span>
        </article>
        <article className="card kpi-card">
          <span className="kpi-label">Catatan Pelanggaran</span>
          <span className="kpi-value">{data.kpi.totalPelanggaran}</span>
          <span className="kpi-sub">Akumulasi pengurang: -{data.kpi.totalPoinPelanggaran} poin</span>
        </article>
        <article className="card kpi-card">
          <span className="kpi-label">Catatan Prestasi</span>
          <span className="kpi-value">{data.kpi.totalPrestasi}</span>
          <span className="kpi-sub">Penghargaan dan keaktifan positif</span>
        </article>
        <article className="card kpi-card">
          <span className="kpi-label">Perlu Pembinaan</span>
          <span className="kpi-value">{data.kpi.totalPerluPembinaan}</span>
          <span className="kpi-sub">Siswa dengan skor di bawah 100</span>
        </article>
      </section>

      <section aria-label="Grafik analisis poin dan kedisiplinan">
        <ActivityRibbon
          label="Analisis Poin & Kedisiplinan Siswa"
          unit="catatan"
          color="#173b63"
          height={132}
          strokeWidth={2.25}
          rounded
          showGrid
          showDelta
          showRange
          data={[
            { label: "Siswa Aktif", value: data.kpi.totalSiswaAktif },
            { label: "Prestasi", value: data.kpi.totalPrestasi },
            { label: "Ringan", value: data.breakdown.ringan },
            { label: "Sedang", value: data.breakdown.sedang },
            { label: "Berat", value: data.breakdown.berat },
            { label: "MPLB", value: data.breakdown.mplbKasus },
            { label: "TJKT", value: data.breakdown.tjktKasus },
            { label: "Pembinaan", value: data.kpi.totalPerluPembinaan },
          ]}
        />
      </section>

      <section className="grid-2" aria-label="Distribusi tingkat dan jurusan">
        <article className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Distribusi Tingkat Pelanggaran</h2>
              <p className="card-sub">Berdasarkan riwayat pelanggaran tercatat</p>
            </div>
          </div>
          <div className="breakdown-list">
            <div>
              <div className="breakdown-row">
                <span>Ringan</span>
                <strong>{data.breakdown.ringan} kasus</strong>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${(data.breakdown.ringan / maxSeverity) * 100}%` }}
                />
              </div>
            </div>
            <div>
              <div className="breakdown-row">
                <span>Sedang</span>
                <strong>{data.breakdown.sedang} kasus</strong>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill is-warning"
                  style={{ width: `${(data.breakdown.sedang / maxSeverity) * 100}%` }}
                />
              </div>
            </div>
            <div>
              <div className="breakdown-row">
                <span>Berat</span>
                <strong>{data.breakdown.berat} kasus</strong>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill is-danger"
                  style={{ width: `${(data.breakdown.berat / maxSeverity) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </article>

        <article className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Sebaran Jurusan &amp; Aksi Cepat</h2>
              <p className="card-sub">Perbandingan pelanggaran tercatat lintas program keahlian</p>
            </div>
          </div>
          <div className="breakdown-list">
            <div>
              <div className="breakdown-row">
                <span>Jurusan MPLB</span>
                <strong>{data.breakdown.mplbKasus} kasus</strong>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${(data.breakdown.mplbKasus / maxJurusan) * 100}%` }}
                />
              </div>
            </div>
            <div>
              <div className="breakdown-row">
                <span>Jurusan TJKT</span>
                <strong>{data.breakdown.tjktKasus} kasus</strong>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill is-warning"
                  style={{ width: `${(data.breakdown.tjktKasus / maxJurusan) * 100}%` }}
                />
              </div>
            </div>
          </div>
          <div className="filter-bar" style={{ marginTop: 18 }}>
            {canCreate && (
              <>
                <Link href="/pelanggaran" className="btn-primary">
                  Input Pelanggaran
                </Link>
                <Link href="/prestasi" className="btn-secondary">
                  Input Prestasi
                </Link>
              </>
            )}
            <Link href="/laporan" className="btn-secondary">
              Lihat Laporan Rekap
            </Link>
            <a href="/api/v1/dashboard/export-pptx" className="btn-secondary">
              Unduh PowerPoint (.pptx)
            </a>
          </div>
        </article>
      </section>

      <section className="grid-2" aria-label="Pemantauan siswa prioritas">
        <article className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Siswa Perlu Pembinaan</h2>
              <p className="card-sub">Urutan skor terendah (skor &lt; 100 atau memiliki pelanggaran)</p>
            </div>
            <Link href="/siswa" className="btn-secondary">
              Semua Siswa
            </Link>
          </div>

          {data.perluPembinaan.length === 0 ? (
            <div className="empty-state">Belum ada siswa dengan catatan pelanggaran.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Siswa</th>
                    <th>Kelas</th>
                    <th className="num">Skor</th>
                    <th>Predikat</th>
                  </tr>
                </thead>
                <tbody>
                  {data.perluPembinaan.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <Link href={`/siswa/${s.id}`} style={{ fontWeight: 600 }}>
                          {s.nama}
                        </Link>
                        <div className="card-sub">{s.nis}</div>
                      </td>
                      <td>{s.namaKelas}</td>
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
        </article>

        <article className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Siswa Berprestasi</h2>
              <p className="card-sub">Siswa aktif dengan tambahan poin penghargaan tertinggi</p>
            </div>
            <Link href="/laporan?urut=tertinggi" className="btn-secondary">
              Rekap Tertinggi
            </Link>
          </div>

          {data.siswaBerprestasi.length === 0 ? (
            <div className="empty-state">Belum ada catatan prestasi siswa.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Siswa</th>
                    <th>Kelas</th>
                    <th className="num">Prestasi</th>
                    <th className="num">Skor</th>
                  </tr>
                </thead>
                <tbody>
                  {data.siswaBerprestasi.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <Link href={`/siswa/${s.id}`} style={{ fontWeight: 600 }}>
                          {s.nama}
                        </Link>
                        <div className="card-sub">{s.nis}</div>
                      </td>
                      <td>{s.namaKelas}</td>
                      <td className="num">+{s.totalPrestasi}</td>
                      <td className="num">
                        <strong>{s.skor}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </section>

      <section className="card" aria-label="Aktivitas pencatatan terbaru">
        <div className="card-head">
          <div>
            <h2 className="card-title">Aktivitas Terbaru</h2>
            <p className="card-sub">10 pencatatan pelanggaran dan prestasi terkini dari database</p>
          </div>
        </div>
        {data.aktivitasTerbaru.length === 0 ? (
          <div className="empty-state">Belum ada aktivitas pencatatan terbaru.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Jenis</th>
                  <th>Siswa</th>
                  <th>Keterangan</th>
                  <th>Petugas</th>
                  <th className="num">Poin</th>
                </tr>
              </thead>
              <tbody>
                {data.aktivitasTerbaru.map((act) => (
                  <tr key={act.key}>
                    <td>{act.tanggal}</td>
                    <td>
                      <span
                        className={`badge ${act.jenis === "pelanggaran" ? "badge-danger" : "badge-success"}`}
                      >
                        {act.jenis === "pelanggaran" ? "Pelanggaran" : "Prestasi"}
                      </span>
                    </td>
                    <td>
                      <Link href={`/siswa/${act.siswaId}`} style={{ fontWeight: 600 }}>
                        {act.siswaNama}
                      </Link>
                      <div className="card-sub">{act.kelas}</div>
                    </td>
                    <td>
                      <span className="badge badge-neutral" style={{ marginRight: 6 }}>
                        {act.kode}
                      </span>
                      {act.judul}
                    </td>
                    <td>{act.petugasNama}</td>
                    <td className="num">
                      <strong>
                        {act.jenis === "pelanggaran" ? `-${act.poin}` : `+${act.poin}`}
                      </strong>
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
