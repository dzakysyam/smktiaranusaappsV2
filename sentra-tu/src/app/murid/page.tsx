import { AppShell } from "@/app/app-shell";
import { MuridPanel } from "@/app/murid/murid-panel";
import { requireWorkspaceActor } from "@/lib/page-guard";
import { toClientActor, toPublicStudent } from "@/lib/public-dto";
import { studentStore } from "@/lib/prisma-student-store";
import { searchStudents } from "@/lib/students";
import { isDemoModeActive } from "@/lib/ui-labels";

export const dynamic = "force-dynamic";

export default async function MuridPage() {
  const actor = await requireWorkspaceActor("/murid");
  const list = await searchStudents(studentStore, actor);
  const serialized = list.map(s => {
    const pub = toPublicStudent(s);
    return {
      ...pub,
      statusDate: pub.statusDate ? pub.statusDate.toISOString() : null,
      createdAt: pub.createdAt.toISOString(),
      updatedAt: pub.updatedAt.toISOString(),
    };
  });
  const clientActor = toClientActor(actor);

  return (
    <AppShell title="Data murid" actor={clientActor} isDemoMode={isDemoModeActive()}>
      <MuridPanel actor={clientActor} initialStudents={serialized} />
    </AppShell>
  );
}
