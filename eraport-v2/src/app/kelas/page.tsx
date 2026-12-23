import { ShellEraport } from "@/components/shell";
import { HalamanKelas } from "@/components/halaman/kelas";

export default function HalamanRuangKelas() {
  return (
    <ShellEraport path="/kelas" izin="kelas:lihat">
      <HalamanKelas />
    </ShellEraport>
  );
}
