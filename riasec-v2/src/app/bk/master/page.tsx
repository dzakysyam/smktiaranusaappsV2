import { DataUnavailable } from "@/components/data-unavailable";
import { redirect } from "next/navigation";
import { MasterStudentsClient } from "@/components/master-students-client";
import { RiasecShell } from "@/components/riasec-shell";
import { hasPermission, isBkStaff } from "@/lib/rbac";
import { DEFAULT_PERIOD_LABEL } from "@/lib/riasec-instrument";
import { listMasterStudents } from "@/lib/repository";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function BkMasterStudentsPage() {
  const session = await getSession();
  if (!session) {
    redirect("/api/auth/login?returnTo=/bk/master");
  }
  if (!isBkStaff(session.role)) {
    redirect("/asesmen");
  }

  const humanisPortalUrl =
    process.env.HUMANIS_PUBLIC_URL?.trim() ||
    process.env.NEXT_PUBLIC_HUMANIS_URL?.trim() ||
    "https://humanis-insight-smktn.vercel.app";

  const students = await listMasterStudents(DEFAULT_PERIOD_LABEL, { includeInactive: true }).catch(() => null);

  return (
    <RiasecShell
      session={session}
      humanisPortalUrl={humanisPortalUrl}
      title="Master Data Siswa"
      subtitle="Kelola populasi siswa per kelas agar persentase partisipasi asesmen akurat"
    >
      {students ? (
        <MasterStudentsClient
          initialStudents={students}
          canEdit={hasPermission(session.role, "bk:master")}
        />
      ) : <DataUnavailable href="/bk/master" />}
    </RiasecShell>
  );
}
