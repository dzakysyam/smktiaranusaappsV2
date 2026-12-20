import { HalamanNilai } from "@/components/halaman/nilai";
import { ShellEraport } from "@/components/shell";
import { HalamanTerlindung } from "@/components/terlindung";

export default async function Page({ searchParams }: { searchParams: Promise<{ mapel?: string; kelas?: string }> }) {
  const q = await searchParams;
  return (
    <HalamanTerlindung path="/nilai">
      <ShellEraport path="/nilai" izin="nilai:input"><HalamanNilai mapel={q.mapel} kelas={q.kelas} /></ShellEraport>
    </HalamanTerlindung>
  );
}
