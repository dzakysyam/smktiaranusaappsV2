import { SentraShellSkeleton, TablePageSkeleton } from "@/app/skeletons";

export default function Loading() {
  return (
    <SentraShellSkeleton title="Surat Keluar">
      <TablePageSkeleton label="Memuat daftar surat keluar" />
    </SentraShellSkeleton>
  );
}
