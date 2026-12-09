import type { Metadata } from "next";
import { Pemindai } from "@/components/pemindai";
import { hariDariTanggal } from "@/domain/waktu";
import { siapkanHalaman } from "@/lib/halaman";
import "../pindai.css";

export const metadata: Metadata = { title: "Pindai QR" };
export const dynamic = "force-dynamic";

export default async function HalamanPindai() {
  const { store, jamServer, hariIni } = await siapkanHalaman("/pindai", "pindai");
  const [jadwal, libur] = await Promise.all([store.daftarJadwal(), store.ambilLibur(hariIni)]);
  const j = jadwal.find((x) => x.hari === hariDariTanggal(hariIni)) ?? null;
  const efektif = Boolean(j?.aktif) && !libur;
  return (
    <Pemindai
      jamServer={jamServer}
      pulangMulai={j?.aktif ? j.pulangMulai : null}
      hariEfektif={efektif}
      keterangan={libur ? `Hari ini libur: ${libur.keterangan}.` : "Tidak ada jadwal presensi hari ini."}
    />
  );
}
