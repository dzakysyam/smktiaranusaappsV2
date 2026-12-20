import { HalamanAmbang } from "@/components/halaman/ambang";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/pengaturan/ambang">
      <ShellEraport path="/pengaturan/ambang" izin="ambang:atur"><HalamanAmbang /></ShellEraport>
    </HalamanTerlindung>
  );
}
