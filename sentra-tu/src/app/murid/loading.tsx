import { SentraShellSkeleton, TablePageSkeleton } from "@/app/skeletons";

export default function Loading() {
  return (
    <SentraShellSkeleton title="Data Murid">
      <TablePageSkeleton label="Memuat data murid" />
    </SentraShellSkeleton>
  );
}
