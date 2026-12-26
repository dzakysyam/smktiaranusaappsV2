import { SentraShellSkeleton, TablePageSkeleton } from "@/app/skeletons";

export default function Loading() {
  return (
    <SentraShellSkeleton title="Arsip & Dokumentasi">
      <TablePageSkeleton label="Memuat arsip dan dokumentasi" />
    </SentraShellSkeleton>
  );
}
