import { KeuanganPageSkeleton, SentraShellSkeleton } from "@/app/skeletons";

export default function Loading() {
  return (
    <SentraShellSkeleton title="Tunggakan">
      <KeuanganPageSkeleton />
    </SentraShellSkeleton>
  );
}
