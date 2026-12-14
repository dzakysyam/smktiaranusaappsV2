import type { Metadata } from "next";
import { kelasLaporan, kelasTerlihat, punyaIzin } from "@/domain/akses";
import { akhirBulan, awalBulan } from "@/domain/waktu";
import { Laporan } from "@/components/laporan";
import { PrestaShell } from "@/components/presta-shell";
import { siapkanHalaman } from "@/lib/halaman";
import { laporan } from "@/lib/layanan";

export const metadata: Metadata = { title: "Laporan" };
export const dynamic = "force-dynamic";

export default async function HalamanLaporan() {
  const { aktor, store, nav, peran, jamServer, hariIni } = await siapkanHalaman("/laporan");
  const boleh = kelasLaporan(aktor) ?? kelasTerlihat(aktor);
  const kelas = (await store.daftarKelas()).filter((k) => boleh === null || boleh.includes(k.id)).map((k) => ({ id: k.id, nama: k.nama }));
  const awal = await laporan(store, aktor, { dari: awalBulan(hariIni), sampai: akhirBulan(hariIni) });
  return (
    <PrestaShell nama={aktor.nama} peran={peran} nav={nav} judul="Laporan Presensi" sub="Harian, mingguan, bulanan, semester, atau rentang bebas" jamServer={jamServer}>
      <Laporan awal={awal} kelas={kelas} bisaUnduh={punyaIzin(aktor, "laporan.unduh")} hariIni={hariIni} />
    </PrestaShell>
  );
}
