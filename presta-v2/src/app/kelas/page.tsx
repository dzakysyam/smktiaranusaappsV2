import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KelasGrid } from "@/components/dasbor";
import { PrestaShell } from "@/components/presta-shell";
import { siapkanHalaman } from "@/lib/halaman";
import { ringkasan } from "@/lib/layanan";

export const metadata: Metadata = { title: "Presensi Kelas" };
export const dynamic = "force-dynamic";

export default async function HalamanKelas({ searchParams }: { searchParams: Promise<{ tanggal?: string }> }) {
  const { aktor, store, nav, peran, jamServer } = await siapkanHalaman("/kelas");
  const sp = await searchParams;
  const r = await ringkasan(store, aktor, sp.tanggal ?? null);
  if (aktor.sekretarisKelasId && r.perKelas.length === 1) redirect(`/kelas/${r.perKelas[0]!.kelasId}?tanggal=${r.tanggal}`);
  return (
    <PrestaShell nama={aktor.nama} peran={peran} nav={nav} judul="Presensi Kelas" sub={r.labelTanggal} jamServer={jamServer}>
      <div className="reveal">
        <KelasGrid baris={r.perKelas} tanggal={r.tanggal} />
      </div>
    </PrestaShell>
  );
}
