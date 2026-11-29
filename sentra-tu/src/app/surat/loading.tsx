import { TablePageSkeleton } from "@/app/skeletons";

export default function Loading() {
  return (
    <div className="app-page">
      <TablePageSkeleton label="Memuat halaman surat keluar" />
    </div>
  );
}
