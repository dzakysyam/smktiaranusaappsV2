import { ShellEraport } from "@/components/shell";
import { HalamanPenugasan } from "@/components/halaman/penugasan";

export default function HalamanPenugasanGuru() {
  return (
    <ShellEraport path="/penugasan" izin="penugasan:kelola">
      <HalamanPenugasan />
    </ShellEraport>
  );
}
