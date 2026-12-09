import type { Metadata } from "next";
import { geserTanggal } from "@/domain/waktu";
import { Pengaturan } from "@/components/pengaturan";
import { PrestaShell } from "@/components/presta-shell";
import { siapkanHalaman } from "@/lib/halaman";

export const metadata: Metadata = { title: "Pengaturan" };
export const dynamic = "force-dynamic";

export default async function HalamanPengaturan() {
  const { aktor, store, nav, peran, jamServer, hariIni } = await siapkanHalaman("/pengaturan", "pengaturan");
  const [jadwal, libur, petugas, kelas, tahunAjaran, siswa] = await Promise.all([
    store.daftarJadwal(),
    store.daftarLibur(geserTanggal(hariIni, -60), geserTanggal(hariIni, 365)),
    store.daftarPetugas(),
    store.daftarKelas(),
    store.daftarTahunAjaran(),
    store.daftarSiswa({ status: "AKTIF" }),
  ]);
  const jumlah = new Map<string, number>();
  for (const s of siswa) if (s.kelasId) jumlah.set(s.kelasId, (jumlah.get(s.kelasId) ?? 0) + 1);
  return (
    <PrestaShell nama={aktor.nama} peran={peran} nav={nav} judul="Pengaturan" sub="Jadwal, hari libur, petugas, kelas" jamServer={jamServer}>
      <Pengaturan awal={{ jadwal, libur, petugas, kelas: kelas.map((k) => ({ ...k, jumlahSiswa: jumlah.get(k.id) ?? 0 })), tahunAjaran }} />
    </PrestaShell>
  );
}
