import { SentraShellSkeleton, TablePageSkeleton } from "@/app/skeletons";

export default function Loading() {
  return (
    <SentraShellSkeleton title="Laporan">
      <TablePageSkeleton label="Memuat laporan keuangan & TU" />
    </SentraShellSkeleton>
  );
}
