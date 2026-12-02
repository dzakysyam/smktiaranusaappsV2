import { AppShell } from "@/app/app-shell";
import { MuridPanel } from "@/app/murid/murid-panel";
import { requireWorkspaceActor } from "@/lib/page-guard";
import { studentStore } from "@/lib/prisma-student-store";
import { searchStudents } from "@/lib/students";
import { isDemoModeActive } from "@/lib/ui-labels";

export const dynamic = "force-dynamic";

export default async function MuridPage() {
  const actor = await requireWorkspaceActor("/murid");
  const list = await searchStudents(studentStore, actor);
  const serialized = list.map(s => ({
    ...s,
    statusDate: s.statusDate ? s.statusDate.toISOString() : null,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  }));

  return (
    <AppShell title="Data murid" actor={actor} isDemoMode={isDemoModeActive()}>
      <MuridPanel actor={actor} initialStudents={serialized} />
    </AppShell>
  );
}
