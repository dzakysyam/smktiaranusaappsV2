import { EpointShell } from "@/components/epoint-shell";
import { SiswaManager } from "@/components/siswa-manager";
import { requirePageSession } from "@/lib/auth-guard";
import { hasPermission } from "@/lib/rbac";
import { listClasses, listStudents } from "@/lib/repository";
import { getLastSyncStatus } from "@/lib/student-sync";
import { studentFilterSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function SiswaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; jurusan?: string; kelasId?: string; status?: string }>;
}) {
  const session = await requirePageSession("/siswa", "epoint.student.read");
  const raw = await searchParams;
  const parsed = studentFilterSchema.safeParse({
    q: raw.q ?? "",
    jurusan: raw.jurusan === "MPLB" || raw.jurusan === "TJKT" ? raw.jurusan : "",
    kelasId: raw.kelasId ?? 0,
    status: raw.status ?? "AKTIF",
  });
  const filter = parsed.success
    ? parsed.data
    : { q: "", jurusan: "" as const, kelasId: 0, status: "AKTIF" as const };

  const [students, classes, lastSync] = await Promise.all([
    listStudents(filter),
    listClasses(),
    getLastSyncStatus(),
  ]);

  return (
    <EpointShell
      session={session}
      title="Data Siswa"
      breadcrumb="E-Point / Layanan Kesiswaan / Data Siswa"
    >
      <SiswaManager
        initialStudents={students}
        classes={classes}
        filter={filter}
        canManage={hasPermission(session.role, "epoint.student.manage")}
        canImport={hasPermission(session.role, "epoint.student.import")}
        initialSync={lastSync}
      />
    </EpointShell>
  );
}
