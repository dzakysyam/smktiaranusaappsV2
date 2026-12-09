import type { Metadata } from "next";
import { punyaIzin } from "@/domain/akses";
import { Pengajuan } from "@/components/pengajuan";
import { PrestaShell } from "@/components/presta-shell";
import { siapkanHalaman } from "@/lib/halaman";
import { daftarPengajuan } from "@/lib/layanan";

export const metadata: Metadata = { title: "Izin & Sakit" };
export const dynamic = "force-dynamic";

export default async function HalamanPengajuan() {
  const { aktor, store, nav, peran, jamServer, hariIni } = await siapkanHalaman("/pengajuan");
  if (!punyaIzin(aktor, "pengajuan.buat") && !punyaIzin(aktor, "pengajuan.verifikasi")) {
    const { redirect } = await import("next/navigation");
    redirect("/dasbor?ditolak=1");
  }
  const awal = await daftarPengajuan(store, aktor, { status: "DIAJUKAN" });
  return (
    <PrestaShell nama={aktor.nama} peran={peran} nav={nav} judul="Izin & Sakit" sub="Pengajuan dan verifikasi wali kelas" jamServer={jamServer}>
      <Pengajuan awal={awal} bisaAjukan={punyaIzin(aktor, "pengajuan.buat")} hariIni={hariIni} kelasSaya={aktor.sekretarisKelasId} />
    </PrestaShell>
  );
}
