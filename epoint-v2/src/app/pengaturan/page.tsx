import { EpointShell } from '@/components/epoint-shell';
import { EpointSettingsStack } from '@/app/pengaturan/pengaturan-client';
import { requirePageSession } from '@/lib/auth-guard';
import { readOidcConfig } from '@/lib/oidc';

export const dynamic = 'force-dynamic';

export default async function PengaturanEpointPage() {
  const session = await requirePageSession('/pengaturan', 'epoint.read');
  const oidc = readOidcConfig();
  const humanisUrl = (oidc?.issuer || 'https://humanis-insight-smktn.vercel.app').replace(/\/$/, '');

  return (
    <EpointShell
      session={session}
      title="Pengaturan"
      breadcrumb="E-Point / Pengaturan"
    >
      <EpointSettingsStack session={session} humanisUrl={humanisUrl} />
    </EpointShell>
  );
}
