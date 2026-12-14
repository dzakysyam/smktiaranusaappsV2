import type { Metadata } from "next";
import { Pemindai } from "@/components/pemindai";
import { PrestaShell } from "@/components/presta-shell";
import { siapkanHalaman } from "@/lib/halaman";
import { aktivitasPindaiHariIni } from "@/lib/layanan";

export const metadata: Metadata = { title: "Pemindai Presensi" };
export const dynamic = "force-dynamic";

export default async function HalamanPindai() {
  const { aktor, store, nav, peran, jamServer } = await siapkanHalaman("/pindai", "pindai");
  const awal = await aktivitasPindaiHariIni(store, aktor);
  return (
    <PrestaShell
      nama={aktor.nama}
      peran={peran}
      nav={nav}
      judul="Presensi Siswa"
      sub={`${awal.labelTanggal} - Pemindai QR dan catatan NIS`}
      jamServer={jamServer}
    >
      <Pemindai awal={awal} />
    </PrestaShell>
  );
}
