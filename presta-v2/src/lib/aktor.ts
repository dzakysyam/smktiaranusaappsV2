import { bentukAktor, bolehMasuk, type Aktor, type TugasPresta } from "@/domain/akses";
import type { PrestaStore } from "./store/types";
import type { PrestaSession } from "./session";

/** Tugas Presta untuk satu nama pengguna Humanis: dari tabel petugas + kelas yang ia walikan. */
export async function tugasUntuk(store: PrestaStore, username: string): Promise<TugasPresta> {
  const u = username.toLowerCase();
  const [petugas, kelas] = await Promise.all([store.ambilPetugas(u), store.daftarKelas()]);
  const aktif = petugas?.aktif ? petugas : null;
  return {
    admin: aktif?.admin ?? false,
    piket: aktif?.piket ?? false,
    waliKelasIds: kelas.filter((k) => k.aktif && k.waliUsername?.toLowerCase() === u).map((k) => k.id),
    sekretarisKelasId: aktif?.sekretarisKelasId ?? null,
  };
}

/** Akun SISWA dikaitkan ke data PRESTA hanya lewat NIS yang sama persis (klaim studentId), tidak pernah lewat nama. */
async function siswaSaya(store: PrestaStore, sesi: PrestaSession): Promise<string | null> {
  if (!sesi.roles.includes("SISWA") || !sesi.nis) return null;
  const s = await store.ambilSiswaNis(sesi.nis.trim());
  return s && s.status === "AKTIF" ? s.id : null;
}

export async function aktorDariSesi(store: PrestaStore, sesi: PrestaSession): Promise<Aktor> {
  const [tugas, siswaSayaId] = await Promise.all([tugasUntuk(store, sesi.username), siswaSaya(store, sesi)]);
  return bentukAktor({ sub: sesi.sub, username: sesi.username.toLowerCase(), nama: sesi.name, peran: sesi.roles, siswaSayaId }, tugas);
}

export { bolehMasuk };
