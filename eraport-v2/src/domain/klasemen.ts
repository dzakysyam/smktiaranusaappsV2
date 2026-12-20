/**
 * Service kanonis klasemen akademik. Menggantikan dua rumus lama eRapor PHP yang berbeda:
 *  - WaliKelasController (halaman nilai): SUM(nilai_akhir) semua mapel, nilai kosong = 0.
 *  - AdminController/WaliKelasController (ekspor): rata-rata semua mapel, tiap nilai dibulatkan, kosong = 0.
 * Keduanya membuat siswa dengan nilai belum masuk terlihat "jatuh" peringkatnya.
 *
 * Rumus DRAF yang disepakati untuk prototipe (label BELUM RESMI sampai disetujui sekolah):
 *  1. Rata-rata nilai akhir FINAL mapel wajib kelas siswa.
 *  2. Siswa diikutkan hanya bila seluruh mapel wajib kelasnya sudah punya nilai FINAL.
 *  3. Rata-rata dibulatkan 2 desimal (half-up) dan nilai sama mendapat peringkat sama (1, 1, 3).
 *  4. Hanya siswa berstatus AKTIF. Siswa pindah/nonaktif tidak diikutkan dan dihitung terpisah.
 */
import { createHash } from "node:crypto";
import { kunciNilai, nilaiSah, type Nilai } from "./nilai";

export const RUMUS_KLASEMEN = {
  kode: "RATA_WAJIB_V1",
  judul: "Rata-rata nilai akhir mapel wajib",
  resmi: false,
  aturan: [
    "Hanya nilai akhir berstatus final yang dihitung.",
    "Seluruh mapel wajib kelas harus sudah final; bila belum, siswa masuk daftar belum lengkap.",
    "Rata-rata dibulatkan dua desimal; nilai sama mendapat peringkat sama.",
    "Hanya siswa aktif. Mapel pilihan tidak dihitung.",
  ],
} as const;

export type SiswaKlasemen = {
  readonly id: string;
  readonly nama: string;
  readonly kelasId: string;
  readonly kelasNama: string;
  readonly program: string;
  readonly aktif: boolean;
};

export type BarisKlasemen = {
  readonly siswaId: string;
  readonly nama: string;
  readonly kelasNama: string;
  readonly program: string;
  readonly rataRata: number;
  readonly jumlahMapel: number;
  readonly peringkat: number;
};

export type BelumLengkap = { readonly siswaId: string; readonly kurang: number; readonly alasan: "NILAI_BELUM_FINAL" | "MAPEL_WAJIB_BELUM_DITETAPKAN" };

export type HasilKlasemen = {
  readonly peringkat: readonly BarisKlasemen[];
  readonly belumLengkap: readonly BelumLengkap[];
  readonly tidakAktif: number;
  readonly versi: string;
};

export function hitungKlasemen(input: {
  readonly siswa: readonly SiswaKlasemen[];
  /** kelasId -> mapelId wajib yang diajarkan di kelas itu pada periode ini. */
  readonly mapelWajibPerKelas: ReadonlyMap<string, readonly string[]>;
  readonly nilai: ReadonlyMap<string, Nilai>;
}): HasilKlasemen {
  const hitung: { s: SiswaKlasemen; rataSen: number; jumlah: number }[] = [];
  const belumLengkap: BelumLengkap[] = [];
  let tidakAktif = 0;

  for (const s of input.siswa) {
    if (!s.aktif) {
      tidakAktif++;
      continue;
    }
    const wajib = input.mapelWajibPerKelas.get(s.kelasId) ?? [];
    if (wajib.length === 0) {
      belumLengkap.push({ siswaId: s.id, kurang: 0, alasan: "MAPEL_WAJIB_BELUM_DITETAPKAN" });
      continue;
    }
    let jumlahSen = 0;
    let kurang = 0;
    for (const mapelId of wajib) {
      const n = input.nilai.get(kunciNilai(s.id, mapelId));
      if (!n || n.status !== "FINAL" || !nilaiSah(n.nilaiAkhir)) {
        kurang++;
        continue;
      }
      jumlahSen += Math.round(n.nilaiAkhir * 100);
    }
    if (kurang > 0) {
      belumLengkap.push({ siswaId: s.id, kurang, alasan: "NILAI_BELUM_FINAL" });
      continue;
    }
    // jumlahSen bilangan bulat -> pembagian lalu Math.round = half-up untuk bilangan positif.
    hitung.push({ s, rataSen: Math.round(jumlahSen / wajib.length), jumlah: wajib.length });
  }

  hitung.sort((a, b) => b.rataSen - a.rataSen || a.s.nama.localeCompare(b.s.nama, "id"));

  const peringkat: BarisKlasemen[] = [];
  let sebelumnya = Number.NaN;
  let rankSaatIni = 0;
  hitung.forEach((h, i) => {
    if (h.rataSen !== sebelumnya) {
      rankSaatIni = i + 1;
      sebelumnya = h.rataSen;
    }
    peringkat.push({
      siswaId: h.s.id,
      nama: h.s.nama,
      kelasNama: h.s.kelasNama,
      program: h.s.program,
      rataRata: h.rataSen / 100,
      jumlahMapel: h.jumlah,
      peringkat: rankSaatIni,
    });
  });

  const versi = createHash("sha256")
    .update(RUMUS_KLASEMEN.kode)
    .update(JSON.stringify(peringkat.map((p) => [p.siswaId, p.rataRata, p.peringkat])))
    .update(JSON.stringify(belumLengkap.map((b) => [b.siswaId, b.kurang])))
    .digest("base64url")
    .slice(0, 16);

  return { peringkat, belumLengkap, tidakAktif, versi };
}
