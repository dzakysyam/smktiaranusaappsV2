import { bentukAktor, TUGAS_KOSONG, type Aktor, type TugasPresta } from "../src/domain/akses";
import { buatStoreMemori } from "../src/lib/store/memory";
import { terbitkanKartu, kartuUntukCetak } from "../src/lib/layanan";

/** Semua data di sini sintetis. Tidak ada nama atau NIS siswa sungguhan. */
export function aktor(username: string, peran: string[], tugas: Partial<TugasPresta> = {}): Aktor {
  return bentukAktor({ sub: `sub-${username}`, username, nama: `Petugas ${username}`, peran }, { ...TUGAS_KOSONG, ...tugas });
}

/** Selasa, 8 Desember 2026 pada jam WIB tertentu. */
export function wib(jam: string, tanggal = "2026-12-08"): Date {
  return new Date(`${tanggal}T${jam}:00+07:00`);
}

export async function siapkan() {
  const store = buatStoreMemori();
  const kelasA = await store.simpanKelas({ nama: "X UJI 1", waliUsername: "wali.a", aktif: true });
  const kelasB = await store.simpanKelas({ nama: "X UJI 2", waliUsername: "wali.b", aktif: true });
  const siswa = [];
  for (let i = 1; i <= 4; i += 1) {
    siswa.push(await store.simpanSiswa({ nis: `UJI-A-${i}`, nama: `Siswa Sintetis A${i}`, jenisKelamin: i % 2 ? "L" : "P", status: "AKTIF", kelasId: kelasA.id }));
  }
  for (let i = 1; i <= 3; i += 1) {
    siswa.push(await store.simpanSiswa({ nis: `UJI-B-${i}`, nama: `Siswa Sintetis B${i}`, jenisKelamin: "P", status: "AKTIF", kelasId: kelasB.id }));
  }
  const admin = aktor("admin.uji", ["ADMIN_IT"]);
  const piket = aktor("piket.uji", ["GURU"], { piket: true });
  const waliA = aktor("wali.a", ["GURU"], { waliKelasIds: [kelasA.id] });
  const waliB = aktor("wali.b", ["GURU"], { waliKelasIds: [kelasB.id] });
  const sekretarisA = aktor("sekre.a", ["SISWA"], { sekretarisKelasId: kelasA.id });
  const kepsek = aktor("kepsek.uji", ["KEPALA_SEKOLAH"]);
  const guru = aktor("guru.uji", ["GURU"]);
  for (const s of siswa) await terbitkanKartu(store, admin, { siswaId: s.id }, wib("05:00"));
  const kartu = await kartuUntukCetak(store, admin, {});
  const qr = new Map(kartu.map((k) => [k.siswaId, k.isi!]));
  return { store, kelasA, kelasB, siswa, qr, admin, piket, waliA, waliB, sekretarisA, kepsek, guru };
}
