import { redirect } from 'next/navigation';
import { TracerShell } from '@/components/tracer-shell';
import { VerificationView } from '@/components/verification-view';
import { getCurrentActor } from '@/lib/auth';
import { getReadyTracerStore } from '@/lib/tracer-store';

export const dynamic = 'force-dynamic';

export default async function VerifikasiPage() {
  const actor = await getCurrentActor();
  if (!actor || actor.role === 'SISWA') {
    redirect('/');
  }

  const humanisPortalUrl = process.env.HUMANIS_API_URL?.trim() || process.env.OIDC_ISSUER?.trim() || 'https://humanis-insight-smktn.vercel.app';
  const store = await getReadyTracerStore();
  const records = store.listAll();

  return (
    <TracerShell actor={actor} humanisPortalUrl={humanisPortalUrl}>
      <VerificationView initialRecords={records} actor={actor} />
    </TracerShell>
  );
}
