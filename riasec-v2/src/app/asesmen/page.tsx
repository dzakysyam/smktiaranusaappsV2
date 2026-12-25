import { redirect } from "next/navigation";
import { RiasecShell } from "@/components/riasec-shell";
import { StudentAssessmentFlow } from "@/components/student-assessment-flow";
import { DEFAULT_PERIOD_LABEL } from "@/lib/riasec-instrument";
import { findAssessmentByNisAndPeriod, findAssessmentDraft } from "@/lib/repository";
import { hasPermission } from "@/lib/rbac";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AsesmenPage() {
  const session = await getSession();
  if (!session) {
    redirect("/api/auth/login?returnTo=/asesmen");
  }

  if (!hasPermission(session.role, "assessment:submit")) redirect("/bk");

  const humanisPortalUrl =
    process.env.HUMANIS_PUBLIC_URL?.trim() ||
    process.env.NEXT_PUBLIC_HUMANIS_URL?.trim() ||
    "https://humanis-insight-smktn.vercel.app";

  const isStudent = session.role === "SISWA";
  const studentNis = session.nis || session.username || "";
  const existingRecord =
    isStudent && studentNis
      ? await findAssessmentByNisAndPeriod(studentNis, DEFAULT_PERIOD_LABEL).catch(() => null)
      : null;
  const existingDraft =
    !existingRecord && isStudent && studentNis
      ? await findAssessmentDraft(studentNis, DEFAULT_PERIOD_LABEL).catch(() => null)
      : null;

  return (
    <RiasecShell
      session={session}
      humanisPortalUrl={humanisPortalUrl}
      title="Asesmen RIASEC"
      subtitle={`Periode ${DEFAULT_PERIOD_LABEL} · SMK Tiara Nusa One`}
    >
      <StudentAssessmentFlow
        session={{ name: session.name, nis: studentNis || undefined, role: session.role }}
        existingRecord={existingRecord}
        existingDraft={existingDraft}
        isProfileUnlinked={isStudent && !studentNis}
      />
    </RiasecShell>
  );
}
