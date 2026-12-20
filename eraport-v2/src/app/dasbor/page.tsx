import { HalamanDasbor } from "@/components/halaman/dasbor";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/dasbor">
      <ShellEraport path="/dasbor" izin={(s) => s.peran !== "SISWA"}><HalamanDasbor /></ShellEraport>
    </HalamanTerlindung>
  );
}
