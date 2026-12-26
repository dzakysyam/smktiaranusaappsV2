import { KeuanganPageSkeleton, SentraShellSkeleton } from "@/app/skeletons";

export default function Loading() {
  return (
    <SentraShellSkeleton title="Loket Pembayaran">
      <KeuanganPageSkeleton />
    </SentraShellSkeleton>
  );
}
