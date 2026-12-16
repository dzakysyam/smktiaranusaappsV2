import { requireWorkspaceActor } from '@/lib/page-guard';
import { toClientActor, toPublicLetter, toPublicReport } from '@/lib/public-dto';
import { store } from '@/lib/prisma-store';
import { AppShell } from '@/app/app-shell';
import { ArsipVault, type ArchiveDocSummary } from '@/app/arsip/arsip-vault';

export const dynamic = 'force-dynamic';

export default async function ArsipPage() {
  const actor = await requireWorkspaceActor('/arsip');
  const [letters, reports] = await Promise.all([store.listLetters(), store.listReports()]);
  const clientActor = toClientActor(actor);

  const letterDocs: ArchiveDocSummary[] = letters.map((l) => {
    const pub = toPublicLetter(l, actor);
    return {
      id: pub.id,
      title: pub.subject || 'Surat Keluar',
      description: `Tujuan: ${pub.recipient || '-'} · Status: ${pub.status}`,
      category: 'surat',
      status: pub.status,
      date: '-',
      href: '/surat',
    };
  });

  const reportDocs: ArchiveDocSummary[] = reports.map((r) => {
    const pub = toPublicReport(r, actor);
    return {
      id: pub.id,
      title: `Laporan TU v${pub.version}`,
      description: `Status: ${pub.status} · Sinkronisasi: ${pub.syncStatus}`,
      category: 'laporan',
      status: pub.status,
      date: `v${pub.version}`,
      href: '/laporan',
    };
  });

  return (
    <AppShell title="Arsip & Dokumentasi" actor={clientActor}>
      <ArsipVault letters={letterDocs} reports={reportDocs} />
    </AppShell>
  );
}
