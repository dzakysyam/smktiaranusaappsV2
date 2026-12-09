import type { Metadata } from "next";
import { kelasTerlihat, punyaIzin } from "@/domain/akses";
import { PrestaShell } from "@/components/presta-shell";
import { DaftarSiswa } from "@/components/siswa";
import { siapkanHalaman } from "@/lib/halaman";
import { daftarSiswaDenganKartu } from "@/lib/layanan";

export const metadata: Metadata = { title: "Siswa & Kartu QR" };
export const dynamic = "force-dynamic";

export default async function HalamanSiswa() {
  const { aktor, store, nav, peran, jamServer } = await siapkanHalaman("/siswa");
  const terlihat = kelasTerlihat(aktor);
  const kelas = (await store.daftarKelas()).filter((k) => terlihat === null || terlihat.includes(k.id)).map((k) => ({ id: k.id, nama: k.nama }));
  const awal = await daftarSiswaDenganKartu(store, aktor, { status: "AKTIF" });
  return (
    <PrestaShell nama={aktor.nama} peran={peran} nav={nav} judul={punyaIzin(aktor, "kartu.kelola") ? "Siswa & Kartu QR" : "Data Siswa"} sub="Data siswa dan status kartu QR" jamServer={jamServer}>
      <DaftarSiswa awal={awal} kelas={kelas} admin={punyaIzin(aktor, "siswa.kelola")} bisaCetak={punyaIzin(aktor, "kartu.cetak")} />
    </PrestaShell>
  );
}
