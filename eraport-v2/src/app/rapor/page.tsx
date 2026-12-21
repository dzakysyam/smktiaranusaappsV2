import { HalamanRapor } from "@/components/halaman/rapor";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/rapor">
      <ShellEraport path="/rapor" izin="rapor_siap"><HalamanRapor /></ShellEraport>
    </HalamanTerlindung>
  );
}
