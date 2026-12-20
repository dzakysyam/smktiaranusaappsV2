import { HalamanKlasemen } from "@/components/halaman/klasemen";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/klasemen">
      <ShellEraport path="/klasemen" izin="klasemen:lihat"><HalamanKlasemen /></ShellEraport>
    </HalamanTerlindung>
  );
}
