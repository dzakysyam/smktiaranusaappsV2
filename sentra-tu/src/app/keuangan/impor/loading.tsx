import { SentraShellSkeleton, TablePageSkeleton } from "@/app/skeletons";

export default function Loading() {
  return (
    <SentraShellSkeleton title="Impor Data Keuangan">
      <TablePageSkeleton label="Memuat halaman impor keuangan" />
    </SentraShellSkeleton>
  );
}
