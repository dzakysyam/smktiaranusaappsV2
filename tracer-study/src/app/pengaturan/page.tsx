import { redirect } from 'next/navigation';
import { TracerShell } from '@/components/tracer-shell';
import { TracerSettingsStack } from '@/app/pengaturan/pengaturan-client';
import { getCurrentActor } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function PengaturanTracerPage() {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect('/api/v1/auth/login?returnTo=%2Fpengaturan');
  }

  const humanisPortalUrl =
    process.env.HUMANIS_API_URL?.trim() || 'https://humanis-insight-smktn.vercel.app';

  return (
    <TracerShell actor={actor} humanisPortalUrl={humanisPortalUrl}>
      <TracerSettingsStack actor={actor} humanisPortalUrl={humanisPortalUrl} />
    </TracerShell>
  );
}
