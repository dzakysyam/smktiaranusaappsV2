import { HalamanUjian } from "@/components/halaman/ujian";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/ujian">
      {(izin) => <ShellEraport path="/ujian" izin="ujian:lihat"><HalamanUjian bolehBuatTl={izin.includes("tindak_lanjut:buat")} /></ShellEraport>}
    </HalamanTerlindung>
  );
}
