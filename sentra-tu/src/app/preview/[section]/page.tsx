import { notFound } from "next/navigation";
import { AppShell } from "@/app/app-shell";
import { WorkOverview } from "@/app/work-overview";
import { Dashboard } from "@/app/ui";
import { KeuanganPanel } from "@/app/keuangan-panel";
import {
  previewActivity,
  previewActor,
  previewFinance,
  previewLetters,
  previewNow,
  previewPayments,
  previewReports,
  previewRowMeta,
} from "@/app/preview/preview-fixtures";

export const dynamic = "force-dynamic";

const sections = [
  ["dashboard", "Beranda"],
  ["surat-masuk", "Surat masuk"],
  ["surat-keluar", "Surat keluar"],
  ["laporan", "Laporan TU"],
  ["keuangan", "Keuangan siswa"],
] as const;

export default async function Preview({ params }: { params: Promise<{ section: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { section } = await params;
  const current = sections.find(([key]) => key === section);
  if (!current) notFound();

  return (
    <AppShell title={current[1]} actor={previewActor} preview>
      <div className="preview-note" role="status">
        <strong>Pratinjau desain</strong>
        <span>Data sintetis, bukan data resmi sekolah, dan tidak terhubung ke database atau SSO</span>
      </div>

      {section === "dashboard" ? (
        <WorkOverview
          letters={previewLetters}
          reports={previewReports}
          financeSummary={previewFinance}
          rowMeta={previewRowMeta}
          activity={previewActivity}
          payments={previewPayments}
          now={previewNow}
          basePath={{
            surat: "/preview/surat-keluar",
            laporan: "/preview/laporan",
            keuangan: "/preview/keuangan",
          }}
        />
      ) : (
        <div className="preview-inert" inert>
          {section === "surat-masuk" && (
            <div className="module-stack">
              <div className="page-head">
                <div>
                  <h1>Surat masuk</h1>
                  <p>Tahap pengembangan berikutnya sambil menunggu keputusan sekolah</p>
                </div>
                <span className="badge badge-neutral">Menunggu keputusan sekolah</span>
              </div>
              <section className="card">
                <div className="card-head">
                  <h2>Belum tersedia</h2>
                </div>
                <p className="empty-state">
                  Pencatatan surat masuk, penomoran, disposisi, dan arsip masih disiapkan sehingga
                  belum ada data yang ditampilkan
                </p>
              </section>
            </div>
          )}
          {section === "surat-keluar" && (
            <Dashboard actor={previewActor} letters={previewLetters} reports={previewReports} tab="surat" />
          )}
          {section === "laporan" && (
            <Dashboard actor={previewActor} letters={previewLetters} reports={previewReports} tab="laporan" />
          )}
          {section === "keuangan" && <KeuanganPanel actor={previewActor} />}
        </div>
      )}
    </AppShell>
  );
}
