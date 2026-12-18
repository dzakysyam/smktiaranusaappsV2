import { notFound, redirect } from "next/navigation";
import { RiasecShell } from "@/components/riasec-shell";
import { StudentDetailView } from "@/components/student-detail-view";
import { hasPermission, isBkStaff } from "@/lib/rbac";
import { findAssessmentById } from "@/lib/repository";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function BkStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/api/auth/login?returnTo=/bk");
  }
  if (!isBkStaff(session.role)) {
    redirect("/asesmen");
  }
  if (!hasPermission(session.role, "bk:detail")) {
    redirect("/bk");
  }

  const { id } = await params;
  const record = await findAssessmentById(id).catch(() => null);
  if (!record) {
    notFound();
  }

  const humanisPortalUrl =
    process.env.HUMANIS_PUBLIC_URL?.trim() ||
    process.env.NEXT_PUBLIC_HUMANIS_URL?.trim() ||
    "https://humanis-insight-smktn.vercel.app";

  return (
    <RiasecShell
      session={session}
      humanisPortalUrl={humanisPortalUrl}
      title={`Detail Siswa · ${record.nama}`}
      subtitle={`NIS ${record.nis} · ${record.kelas} · Kode Holland ${record.hollandCode}`}
    >
      <StudentDetailView record={record} />
    </RiasecShell>
  );
}
