import { HalamanDetailTindakLanjut } from "@/components/halaman/tindak-lanjut";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <HalamanTerlindung path={`/tindak-lanjut/${id}`}>
      <ShellEraport path="/tindak-lanjut" izin="tindak_lanjut:lihat"><HalamanDetailTindakLanjut id={id} /></ShellEraport>
    </HalamanTerlindung>
  );
}
