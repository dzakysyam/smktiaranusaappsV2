import { SentraShellSkeleton, TablePageSkeleton } from "@/app/skeletons";

export default function Loading() {
  return (
    <SentraShellSkeleton title="Data Master">
      <TablePageSkeleton label="Memuat data master" />
    </SentraShellSkeleton>
  );
}
