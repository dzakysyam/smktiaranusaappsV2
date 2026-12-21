/**
 * Pembungkus server untuk halaman terlindungi: tanpa sesi -> ke SSO Humanis (returnTo halaman ini);
 * peran belum dibuka (CR-003) -> halaman ditolak dengan tombol kembali ke Humanis, tanpa redirect loop.
 */
import type * as React from "react";
import { punyaIzin, type Izin } from "@/domain/akses";
import { bangunAktor } from "@/lib/layanan";
import { wajibMasuk } from "@/lib/halaman";
import { ambilStore } from "@/lib/store";
import { Ditolak } from "./status";

const SEMUA: Izin[] = ["tindak_lanjut:buat", "ujian:catat", "nilai:input", "rapor:ajukan", "rapor:tinjau", "klasemen:lihat", "ambang:atur"];

export async function HalamanTerlindung({ path, children }: { path: string; children: React.ReactNode | ((izin: Izin[]) => React.ReactNode) }) {
  const h = await wajibMasuk(path);
  if ("ditolak" in h) {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <Ditolak pesan="Matriks akses Humanis saat ini memberi modul eRapor untuk Guru, BK, dan Kepala Sekolah. Akses peran Anda menunggu persetujuan sekolah (CR-003)." />
      </main>
    );
  }
  if (typeof children !== "function") return <>{children}</>;
  const aktor = await bangunAktor(await ambilStore(), h.sesi);
  return <>{children(SEMUA.filter((i) => punyaIzin(aktor, i)))}</>;
}
