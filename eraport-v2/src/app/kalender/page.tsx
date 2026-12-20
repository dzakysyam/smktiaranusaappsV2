import { HalamanKalender } from "@/components/halaman/kalender";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/kalender">
      <ShellEraport path="/kalender" izin="kalender:lihat"><HalamanKalender /></ShellEraport>
    </HalamanTerlindung>
  );
}
