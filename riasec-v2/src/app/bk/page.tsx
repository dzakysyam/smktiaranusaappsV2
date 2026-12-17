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

  const initialData = await getBkDashboardData().catch(() => ({
    periodLabel: "2026/2027",
    availablePeriods: ["2026/2027"],
    availableClasses: [],
    totalSiswa: 0,
    sudahAsesmen: 0,
    belumAsesmen: 0,
    participationPct: 0,
    classProgress: [],
    typeCounts: { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 },
    recentAssessments: [],
    assessments: [],
  }));

  return (
    <RiasecShell
      session={session}
      humanisPortalUrl={humanisPortalUrl}
      title="Dashboard BK RIASEC"
      subtitle="Pemantauan pengisian minat bakat, kelas belum selesai, dan sebaran tipe Holland"
    >
      <BkDashboardClient
        initialData={initialData}
        canManageMaster={hasPermission(session.role, "bk:master")}
      />
    </RiasecShell>
  );
}
