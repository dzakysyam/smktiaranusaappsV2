import type { Metadata } from "next";
import { kelasLaporan, kelasTerlihat } from "@/domain/akses";
import { JADWAL_BAWAAN } from "@/domain/presensi";
import { geserTanggal, hariDariTanggal } from "@/domain/waktu";
import { Analitik } from "@/components/analitik";
import { PrestaShell } from "@/components/presta-shell";
import { siapkanHalaman } from "@/lib/halaman";
import { analitik } from "@/lib/layanan-analitik";
import "./analitik.css";

export const metadata: Metadata = { title: "Analitik" };
export const dynamic = "force-dynamic";

export default async function HalamanAnalitik() {
  const { aktor, store, nav, peran, jamServer, hariIni } = await siapkanHalaman("/analitik", "analitik");
  const boleh = kelasLaporan(aktor) ?? kelasTerlihat(aktor);
  const [kelasSemua, jadwal] = await Promise.all([store.daftarKelas(), store.daftarJadwal()]);
  const kelas = kelasSemua.filter((k) => boleh === null || boleh.includes(k.id)).map((k) => ({ id: k.id, nama: k.nama }));
  const daftar = jadwal.length ? jadwal : JADWAL_BAWAAN;
  const acuan = daftar.find((j) => j.aktif && j.hari === hariDariTanggal(hariIni)) ?? daftar.find((j) => j.aktif) ?? JADWAL_BAWAAN[0]!;
  const awal = await analitik(store, aktor, { dari: geserTanggal(hariIni, -27), sampai: hariIni });
  return (
    <PrestaShell nama={aktor.nama} peran={peran} nav={nav} judul="Analitik Kehadiran" sub="Pola kedatangan, keterlambatan, dan siswa yang perlu ditindaklanjuti" jamServer={jamServer}>
      <Analitik awal={awal} kelas={kelas} hariIni={hariIni} batasMasuk={acuan.batasMasuk} />
    </PrestaShell>
  );
}
