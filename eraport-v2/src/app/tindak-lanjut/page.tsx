import { HalamanTindakLanjut } from "@/components/halaman/tindak-lanjut";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/tindak-lanjut">
      <ShellEraport path="/tindak-lanjut" izin="tindak_lanjut:lihat"><HalamanTindakLanjut /></ShellEraport>
    </HalamanTerlindung>
  );
}
