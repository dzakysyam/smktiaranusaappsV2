import { HalamanNotifikasi } from "@/components/halaman/notifikasi";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/notifikasi">
      <ShellEraport path="/notifikasi" izin="notifikasi:lihat">
        <HalamanNotifikasi />
      </ShellEraport>
    </HalamanTerlindung>
  );
}
