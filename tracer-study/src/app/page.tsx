import { StudentBiodataPage } from '@/components/student-biodata-page';
import { TracerDashboardView, TracerLoginGate } from '@/components/tracer-dashboard';
import { TracerShell } from '@/components/tracer-shell';
import { ReminderBanner } from '@/components/report-reminder';
import { getCurrentActor } from '@/lib/auth';
import { getReadyTracerStore, persistTracerRecords } from '@/lib/tracer-store';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const actor = await getCurrentActor();
  const humanisPortalUrl = process.env.HUMANIS_API_URL?.trim() || process.env.OIDC_ISSUER?.trim() || 'https://humanis-insight-smktn.vercel.app';

  const oidcConfigured = Boolean(process.env.OIDC_ISSUER?.trim());

  if (!actor) {
    return (
      <TracerLoginGate
        humanisPortalUrl={humanisPortalUrl}
        oidcConfigured={oidcConfigured}
      />
    );
  }

  const store = await getReadyTracerStore();

  // Siswa / Alumni selalu diarahkan ke formulir miliknya sendiri, tidak pernah ke dashboard sekolah.
  if (actor.role === 'SISWA') {
    if (!actor.alumniId) {
      return (
        <TracerLoginGate humanisPortalUrl={humanisPortalUrl} oidcConfigured={oidcConfigured} />
      );
    }
    const existed = Boolean(store.findById(actor.alumniId.trim().toUpperCase()));
    const ownRecord = store.ensureStudentRecord(actor.alumniId, actor.displayName);
    if (!existed) {
      await persistTracerRecords([ownRecord]);
    }
    return <StudentBiodataPage initialRecord={ownRecord} />;
  }

  const summary = store.getSummary();

  return (
    <TracerShell actor={actor} humanisPortalUrl={humanisPortalUrl}>
      <ReminderBanner />
      <TracerDashboardView initialSummary={summary} actor={actor} />
    </TracerShell>
  );
}
