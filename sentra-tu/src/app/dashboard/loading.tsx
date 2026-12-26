import { DashboardSkeleton, SentraShellSkeleton } from "@/app/skeletons";

export default function Loading() {
  return (
    <SentraShellSkeleton title="Beranda">
      <DashboardSkeleton />
    </SentraShellSkeleton>
  );
}
