import type { Metadata } from "next";
import { punyaIzin } from "@/domain/akses";
import { Dasbor } from "@/components/dasbor";
import { PrestaShell } from "@/components/presta-shell";
import { ReminderBanner } from "@/components/report-reminder";
import { siapkanHalaman } from "@/lib/halaman";
import { ringkasan } from "@/lib/layanan";

export const metadata: Metadata = { title: "Dasbor" };
export const dynamic = "force-dynamic";

export default async function HalamanDasbor({ searchParams }: { searchParams: Promise<{ ditolak?: string }> }) {
  const { aktor, store, nav, peran, jamServer, isDataUji } = await siapkanHalaman("/dasbor");
  const sp = await searchParams;
  const awal = await ringkasan(store, aktor, null);
  return (
    <PrestaShell nama={aktor.nama} peran={peran} nav={nav} judul="Dasbor Presensi" sub={awal.labelTanggal} jamServer={jamServer} isDataUji={isDataUji}>
      {sp.ditolak ? <div className="alert alert-error" role="alert">Halaman tadi tidak tersedia untuk peran Anda.</div> : null}
      <ReminderBanner />
      <Dasbor awal={awal} nama={aktor.nama} bisaPindai={punyaIzin(aktor, "pindai")} />
    </PrestaShell>
  );
}
