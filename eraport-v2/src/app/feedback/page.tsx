import { HalamanFeedback } from "@/components/halaman/feedback";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page() {
  return (
    <HalamanTerlindung path="/feedback">
      <ShellEraport path="/feedback" izin="feedback:lihat">
        <HalamanFeedback />
      </ShellEraport>
    </HalamanTerlindung>
  );
}
