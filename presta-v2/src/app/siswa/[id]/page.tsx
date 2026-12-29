import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { KontakOrtu } from "@/components/kontak-ortu";
import { PrestaShell } from "@/components/presta-shell";
import { punyaIzin } from "@/domain/akses";
import { RiwayatSiswa } from "@/components/riwayat-siswa";
import { siapkanHalaman } from "@/lib/halaman";
import { GalatLayanan, riwayatSiswa } from "@/lib/layanan";

export const metadata: Metadata = { title: "Riwayat Siswa" };
export const dynamic = "force-dynamic";

export default async function HalamanRiwayat({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { aktor, store, nav, peran, jamServer } = await siapkanHalaman(`/siswa/${id}`);
  let data;
  try {
    data = await riwayatSiswa(store, aktor, id, {});
  } catch (e) {
    if (e instanceof GalatLayanan && e.status === 404) notFound();
    if (e instanceof GalatLayanan && e.status === 403) redirect("/dasbor?ditolak=1");
    throw e;
  }
  return (
    <PrestaShell nama={aktor.nama} peran={peran} nav={nav} judul={data.siswa.nama} sub={`${data.kelas?.nama ?? "Tanpa kelas"} · NIS ${data.siswa.nis}`} jamServer={jamServer}>
      <RiwayatSiswa data={data} />
      {punyaIzin(aktor, "kontak.kelola") && (aktor.admin || aktor.kepalaSekolah || (data.kelas !== null && aktor.waliKelasIds.includes(data.kelas.id))) ? (
        <KontakOrtu siswaId={data.siswa.id} namaSiswa={data.siswa.nama} />
      ) : null}
    </PrestaShell>
  );
}
