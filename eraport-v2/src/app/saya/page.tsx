import { HalamanSaya } from "@/components/halaman/saya";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/saya">
      <ShellEraport path="/saya" izin="nilai_saya:lihat"><HalamanSaya /></ShellEraport>
    </HalamanTerlindung>
  );
}
