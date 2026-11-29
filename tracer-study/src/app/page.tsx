import { StudentBiodataPage } from '@/components/student-biodata-page';
import { TracerDashboardView } from '@/components/tracer-dashboard';
import { TracerLandingPage } from '@/components/tracer-landing';
import { TracerShell } from '@/components/tracer-shell';
import { getCurrentActor } from '@/lib/auth';
import { getTracerStore } from '@/lib/tracer-store';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const store = getTracerStore();
  const actor = await getCurrentActor();
  const humanisPortalUrl = process.env.HUMANIS_API_URL?.trim() || 'http://localhost:3000';
  const summary = store.getSummary();

  if (!actor) {
    return <TracerLandingPage summary={summary} humanisPortalUrl={humanisPortalUrl} />;
  }

  if (actor.role === 'SISWA' && actor.alumniId) {
    const ownRecord = store.findById(actor.alumniId);
    if (ownRecord) {
      return <StudentBiodataPage initialRecord={ownRecord} />;
    }
  }

  return (
    <TracerShell actor={actor} humanisPortalUrl={humanisPortalUrl}>
      <TracerDashboardView initialSummary={summary} actor={actor} />
    </TracerShell>
  );
}
