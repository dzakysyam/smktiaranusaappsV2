import { SentraShellSkeleton, TablePageSkeleton } from "@/app/skeletons";

export default function Loading() {
  return (
    <SentraShellSkeleton title="Pengaturan">
      <TablePageSkeleton label="Memuat pengaturan" />
    </SentraShellSkeleton>
  );
}
