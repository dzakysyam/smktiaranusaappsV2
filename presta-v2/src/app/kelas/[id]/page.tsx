import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DetailKelas } from "@/components/detail-kelas";
import { PrestaShell } from "@/components/presta-shell";
import { siapkanHalaman } from "@/lib/halaman";
import { detailKelas, GalatLayanan } from "@/lib/layanan";

export const metadata: Metadata = { title: "Detail Kelas" };
export const dynamic = "force-dynamic";

export default async function HalamanDetailKelas({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tanggal?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { aktor, store, nav, peran, jamServer } = await siapkanHalaman(`/kelas/${id}`);
  let d;
  try {
    d = await detailKelas(store, aktor, id, sp.tanggal ?? null);
  } catch (e) {
    if (e instanceof GalatLayanan && e.status === 404) notFound();
    if (e instanceof GalatLayanan && e.status === 403) redirect("/dasbor?ditolak=1");
    throw e;
  }
  return (
    <PrestaShell nama={aktor.nama} peran={peran} nav={nav} judul={d.kelas.nama} sub={d.labelTanggal} jamServer={jamServer}>
      <DetailKelas awal={d} />
    </PrestaShell>
  );
}
