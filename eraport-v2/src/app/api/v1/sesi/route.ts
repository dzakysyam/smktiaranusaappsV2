import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { LABEL_PERAN, punyaIzin, type Izin } from "@/domain/akses";
import { aktorDariRequest } from "@/lib/api";

const SEMUA: readonly Izin[] = [
  "dasbor", "kelengkapan:lihat", "bawah_ambang:lihat", "ujian:lihat", "ujian:catat", "tindak_lanjut:lihat", "tindak_lanjut:buat",
  "nilai:input", "rapor:ajukan", "rapor:tinjau", "klasemen:lihat", "kalender:lihat", "ambang:atur", "nilai_saya:lihat",
  "feedback:lihat", "feedback:kirim", "feedback:kelola", "notifikasi:lihat", "leger:lihat", "rapor:cetak",
  "kelas:lihat", "kelas:kelola", "penugasan:kelola",
];

/** Identitas untuk kerangka halaman (menu sesuai izin). Backend tetap memeriksa ulang setiap rute. */
export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const a = h.aktor;
  const isDataUji =
    process.env.NODE_ENV !== "production" &&
    (await h.store.daftarPeriode()).some((p) => p.aktif && p.id.startsWith("uji-"));
  return NextResponse.json({
    nama: a.nama,
    peran: a.peran,
    labelPeran: a.kelasWali.length ? `${LABEL_PERAN[a.peran]} · Wali kelas` : LABEL_PERAN[a.peran],
    izin: SEMUA.filter((i) => punyaIzin(a, i)),
    tertaut: a.peran === "SISWA" ? a.siswaId !== null : a.peran === "GURU" || a.peran === "BK" ? a.guruId !== null : true,
    isDataUji,
  });
}
