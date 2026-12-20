import { HalamanRapor } from "@/components/halaman/rapor";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/rapor">
      <ShellEraport path="/rapor" izin={(s) => s.izin.includes("rapor:ajukan") || s.izin.includes("rapor:tinjau") || s.peran === "ADMIN"}><HalamanRapor /></ShellEraport>
    </HalamanTerlindung>
  );
}
