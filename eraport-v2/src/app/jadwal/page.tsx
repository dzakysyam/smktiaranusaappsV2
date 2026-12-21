import { HalamanJadwal } from "@/components/halaman/jadwal";
import { ShellEraport } from "@/components/shell";

export default function Page() {
  return (
    <ShellEraport path="/jadwal">
      <HalamanJadwal />
    </ShellEraport>
  );
}
