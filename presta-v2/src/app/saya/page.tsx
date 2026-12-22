import type { Metadata } from "next";
import { PrestaShell } from "@/components/presta-shell";
import { RiwayatSiswa } from "@/components/riwayat-siswa";
import { siapkanHalaman } from "@/lib/halaman";
import { riwayatSiswa } from "@/lib/layanan";

export const metadata: Metadata = { title: "Kehadiran saya" };
export const dynamic = "force-dynamic";

/** Halaman siswa: hanya riwayat kehadiran miliknya sendiri (akun dikaitkan lewat NIS, bukan nama). */
export default async function HalamanSaya() {
  const { aktor, store, nav, peran, jamServer, isDataUji } = await siapkanHalaman("/saya", "saya");
  const data = await riwayatSiswa(store, aktor, aktor.siswaSayaId!, {});
  return (
    <PrestaShell nama={aktor.nama} peran={peran} nav={nav} judul="Kehadiran saya" sub={data.kelas ? `${data.siswa.nama} · ${data.kelas.nama}` : data.siswa.nama} jamServer={jamServer} isDataUji={isDataUji}>
      <RiwayatSiswa data={data} />
    </PrestaShell>
  );
}
