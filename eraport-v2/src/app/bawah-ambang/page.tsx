import { HalamanBawahAmbang } from "@/components/halaman/bawah-ambang";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/bawah-ambang">
      {(izin) => <ShellEraport path="/bawah-ambang" izin="bawah_ambang:lihat"><HalamanBawahAmbang bolehBuat={izin.includes("tindak_lanjut:buat")} /></ShellEraport>}
    </HalamanTerlindung>
  );
}
