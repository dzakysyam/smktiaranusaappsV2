import { DataUnavailable } from "@/components/data-unavailable";
import { redirect } from "next/navigation";
import { BkDashboardClient } from "@/components/bk-dashboard-client";
import { RiasecShell } from "@/components/riasec-shell";
import { hasPermission, isBkStaff } from "@/lib/rbac";
import { getBkDashboardData } from "@/lib/repository";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function BkDashboardPage() {
  const session = await getSession();
  if (!session) {
    redirect("/api/auth/login?returnTo=/bk");
  }
  if (!isBkStaff(session.role)) {
    redirect("/asesmen");
  }

  const humanisPortalUrl =
    process.env.HUMANIS_PUBLIC_URL?.trim() ||
    process.env.NEXT_PUBLIC_HUMANIS_URL?.trim() ||
    "https://humanis-insight-smktn.vercel.app";

  const canViewDetails = hasPermission(session.role, "bk:detail");
  const canExportCsv = hasPermission(session.role, "bk:export");
  const canManageMaster = hasPermission(session.role, "bk:master");

  const rawData = await getBkDashboardData().catch(() => null);
  const initialData = rawData && !canViewDetails
    ? { ...rawData, recentAssessments: [], assessments: [] }
    : rawData;

  return (
    <RiasecShell
      session={session}
      humanisPortalUrl={humanisPortalUrl}
      title={canViewDetails ? "Dashboard BK RIASEC" : "Ringkasan RIASEC"}
      subtitle={
        canViewDetails
          ? "Pemantauan pengisian minat bakat, kelas belum selesai, dan sebaran tipe Holland"
          : "Ringkasan agregat partisipasi kelas dan sebaran tipe Holland (mode privasi Kepala Sekolah)"
      }
    >
      {initialData ? (
        <BkDashboardClient
          initialData={initialData}
          canManageMaster={canManageMaster}
          canViewDetails={canViewDetails}
          canExportCsv={canExportCsv}
          canSubmit={hasPermission(session.role, "assessment:submit")}
        />
      ) : <DataUnavailable href="/bk" />}
    </RiasecShell>
  );
}
