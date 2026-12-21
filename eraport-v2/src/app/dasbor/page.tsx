import { HalamanDasbor } from "@/components/halaman/dasbor";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/dasbor">
      <ShellEraport path="/dasbor" izin="non_siswa"><HalamanDasbor /></ShellEraport>
    </HalamanTerlindung>
  );
}
