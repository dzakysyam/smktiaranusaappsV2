import { redirect } from "next/navigation";
import { labelPeran, punyaIzin, type Aktor, type Izin } from "@/domain/akses";
import type { ItemNav } from "@/components/presta-shell";
import { aktorDariSesi, bolehMasuk } from "./aktor";
import { readOidcConfig } from "./oidc";
import { getSession } from "./session";
import { ambilStore } from "./store";
import type { PrestaStore } from "./store/types";
import { kelasVerifikasi } from "@/domain/akses";
import { waktuSekolah } from "@/domain/waktu";

export type KonteksHalaman = {
  aktor: Aktor;
  store: PrestaStore;
  nav: ItemNav[];
  peran: string;
  jamServer: string;
  hariIni: string;
  isDataUji: boolean;
};

/**
 * Guard halaman server. Belum masuk -> langsung ke alur SSO Humanis (akses URL langsung tetap bisa).
 * Tidak punya izin halaman -> kembali ke dasbor dengan penanda ditolak.
 */
export async function siapkanHalaman(returnTo: string, izin: Izin = "lihat.ringkasan"): Promise<KonteksHalaman> {
  const sesi = await getSession();
  if (!sesi) {
    redirect(readOidcConfig() ? `/api/auth/login?returnTo=${encodeURIComponent(returnTo)}` : `/masuk?returnTo=${encodeURIComponent(returnTo)}`);
  }
  const store = await ambilStore();
  const aktor = await aktorDariSesi(store, sesi);
  if (!bolehMasuk(aktor)) redirect("/masuk?error=tanpa_tugas");
  // Siswa tanpa tugas staf tidak punya dasbor: arahkan ke halamannya sendiri supaya tidak berputar-putar.
  if (!punyaIzin(aktor, izin)) redirect(punyaIzin(aktor, "lihat.ringkasan") ? "/dasbor?ditolak=1" : "/saya");
  const w = waktuSekolah(new Date());

  let menunggu = 0;
  if (punyaIzin(aktor, "pengajuan.verifikasi")) {
    menunggu = (await store.daftarPengajuan({ status: "DIAJUKAN", kelasIds: kelasVerifikasi(aktor), batas: 100 })).length;
  }
  const staf = punyaIzin(aktor, "lihat.ringkasan");
  const nav: ItemNav[] = [
    ...(staf ? [{ href: "/dasbor", label: "Dasbor", ikon: "dasbor" as const, grup: "Utama" }] : []),
    ...(punyaIzin(aktor, "pindai") ? [{ href: "/pindai", label: "Pindai QR", ikon: "pindai" as const, grup: "Utama" }] : []),
    ...(punyaIzin(aktor, "saya") ? [{ href: "/saya", label: "Kehadiran saya", ikon: "saya" as const, grup: "Utama" }] : []),
    ...(staf ? [{ href: "/kelas", label: aktor.sekretarisKelasId ? "Kelas Saya" : "Presensi Kelas", ikon: "kelas" as const, grup: "Presensi" }] : []),
    ...(punyaIzin(aktor, "pengajuan.buat") || punyaIzin(aktor, "pengajuan.verifikasi")
      ? [{ href: "/pengajuan", label: "Izin & Sakit", ikon: "pengajuan" as const, jumlah: menunggu, grup: "Presensi" }]
      : []),
    ...(staf ? [{ href: "/siswa", label: punyaIzin(aktor, "kartu.kelola") ? "Siswa & Kartu QR" : "Data Siswa", ikon: "siswa" as const, grup: "Data" }] : []),
    ...(staf ? [{ href: "/laporan", label: "Laporan", ikon: "laporan" as const, grup: "Laporan" }] : []),
    ...(punyaIzin(aktor, "analitik") ? [{ href: "/analitik", label: "Analitik", ikon: "analitik" as const, grup: "Laporan" }] : []),
    ...(punyaIzin(aktor, "pengaturan") ? [{ href: "/pengaturan", label: "Pengaturan", ikon: "pengaturan" as const, grup: "Sistem" }] : []),
    { href: "/panduan", label: "Panduan", ikon: "panduan" as const, grup: "Sistem" },
  ];
  const isDataUji =
    process.env.NODE_ENV !== "production" &&
    (await store.daftarKelas()).some((k) => k.nama.endsWith("(Uji)"));
  return { aktor, store, nav, peran: labelPeran(aktor), jamServer: w.jam, hariIni: w.tanggal, isDataUji };
}
