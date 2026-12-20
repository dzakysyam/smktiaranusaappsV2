import { HalamanLeger } from "@/components/halaman/leger";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/leger">
      <ShellEraport path="/leger" izin="leger:lihat">
        <HalamanLeger />
      </ShellEraport>
    </HalamanTerlindung>
  );
}
