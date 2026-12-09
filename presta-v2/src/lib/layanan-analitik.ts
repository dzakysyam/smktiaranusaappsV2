import { kelasLaporan, kelasTerlihat, punyaIzin, type Aktor } from "@/domain/akses";
import {
  peringkatKelas,
  polaPerHari,
  sebaranJamMasuk,
  selisih,
  siswaPerluPerhatian,
  siswaSeringTerlambat,
  trenMingguan,
} from "@/domain/analitik";
import { hitungPerKelas, hitungRentang, petaCatatan, tingkatKehadiran } from "@/domain/rekap";
import { geserTanggal, isTanggal, rentangTanggal, waktuSekolah } from "@/domain/waktu";
import { GalatLayanan, hariEfektif } from "./layanan";
import type { PrestaStore } from "./store/types";

export type FilterAnalitik = { readonly dari: string; readonly sampai: string; readonly kelasId?: string | null };

/**
 * Analitik kehadiran untuk rentang dan cakupan kelas yang sama dengan Laporan.
 * Pembanding = rentang kalender dengan panjang sama tepat sebelum `dari`.
 */
export async function analitik(store: PrestaStore, aktor: Aktor, f: FilterAnalitik, now = new Date()) {
  if (!punyaIzin(aktor, "analitik")) throw new GalatLayanan(403, "AKSES_DITOLAK", "Analitik hanya untuk admin, kepala sekolah, BK, guru piket, dan wali kelas.");
  if (!isTanggal(f.dari) || !isTanggal(f.sampai) || f.dari > f.sampai) throw new GalatLayanan(400, "RENTANG_TIDAK_VALID", "Rentang tanggal tidak valid.");
  const panjang = rentangTanggal(f.dari, f.sampai).length;
  if (panjang > 366) throw new GalatLayanan(400, "RENTANG_TERLALU_PANJANG", "Rentang analitik maksimal satu tahun.");

  const hariIni = waktuSekolah(now).tanggal;
  const boleh = kelasLaporan(aktor) ?? kelasTerlihat(aktor);
  const kelas = (await store.daftarKelas()).filter((k) => (boleh === null || boleh.includes(k.id)) && (!f.kelasId || k.id === f.kelasId));
  if (f.kelasId && kelas.length === 0) throw new GalatLayanan(403, "DI_LUAR_KELAS", "Anda tidak punya akses ke kelas ini.");
  const kelasIds = new Set(kelas.map((k) => k.id));
  const siswa = (await store.daftarSiswa({ status: "AKTIF" })).filter((s) => s.kelasId && kelasIds.has(s.kelasId));

  const sebelumSampai = geserTanggal(f.dari, -1);
  const sebelumDari = geserTanggal(f.dari, -panjang);
  const [efektif, efektifSebelum] = await Promise.all([
    hariEfektif(store, f.dari, f.sampai, hariIni),
    hariEfektif(store, sebelumDari, sebelumSampai, hariIni),
  ]);
  const semua = [...efektifSebelum, ...efektif];
  const presensi = semua.length
    ? await store.daftarPresensi({ dari: semua[0]!, sampai: semua[semua.length - 1]!, siswaIds: siswa.map((s) => s.id) })
    : [];
  const peta = petaCatatan(presensi);
  const hariSet = new Set(efektif);

  const total = hitungRentang(siswa, efektif, peta);
  const totalSebelum = hitungRentang(siswa, efektifSebelum, peta);
  const tingkat = tingkatKehadiran(total);
  const tingkatSebelum = tingkatKehadiran(totalSebelum);
  const persenTerlambat = total.hadir ? Math.round((total.terlambat / total.hadir) * 1000) / 10 : null;
  const persenTerlambatSebelum = totalSebelum.hadir ? Math.round((totalSebelum.terlambat / totalSebelum.hadir) * 1000) / 10 : null;

  const petaSiswa = new Map(siswa.map((s) => [s.id, s]));
  const petaKelas = new Map(kelas.map((k) => [k.id, k.nama]));
  const identitas = (id: string) => {
    const s = petaSiswa.get(id);
    return { siswaId: id, nama: s?.nama ?? "-", nis: s?.nis ?? "-", kelas: petaKelas.get(s?.kelasId ?? "") ?? "-" };
  };

  return {
    dari: f.dari,
    sampai: f.sampai,
    jumlahHariEfektif: efektif.length,
    jumlahSiswa: siswa.length,
    pembanding: { dari: sebelumDari, sampai: sebelumSampai, jumlahHariEfektif: efektifSebelum.length },
    total,
    tingkat,
    tingkatSebelum,
    selisihTingkat: selisih(tingkat, tingkatSebelum),
    persenTerlambat,
    selisihTerlambat: selisih(persenTerlambat, persenTerlambatSebelum),
    seringTerlambat: siswaSeringTerlambat(siswa, efektif, peta).map((x) => ({ ...identitas(x.siswaId), ...x })),
    ...(() => {
      const semua = siswaPerluPerhatian(siswa, efektif, peta, undefined, Number.MAX_SAFE_INTEGER);
      return { jumlahPerluPerhatian: semua.length, perluPerhatian: semua.slice(0, 10).map((x) => ({ ...identitas(x.siswaId), ...x })) };
    })(),
    polaHari: polaPerHari(siswa, efektif, peta),
    jamMasuk: sebaranJamMasuk(presensi.filter((c) => hariSet.has(c.tanggal))),
    mingguan: trenMingguan(siswa, efektif, peta),
    kelas: peringkatKelas(hitungPerKelas(siswa, efektif, peta)).map((k) => ({ ...k, nama: petaKelas.get(k.kelasId) ?? "-" })),
  };
}

export type HasilAnalitik = Awaited<ReturnType<typeof analitik>>;
