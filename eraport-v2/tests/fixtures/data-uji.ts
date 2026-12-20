/**
 * Fixture KHUSUS UJI OTOMATIS (folder tests/). Tidak dibundel ke aplikasi dan tidak bisa dimuat dari aplikasi:
 * aplikasi hanya membaca data sekolah dari PostgreSQL. Nama memakai kata "Demo" agar tidak tertukar dengan data asli.
 */
import type { Agenda } from "../../src/domain/kalender";
import type { Ambang, Nilai } from "../../src/domain/nilai";
import type { CatatanUjian, Ujian } from "../../src/domain/ujian";
import type { DataAwal } from "../../src/lib/store/memory";
import type { Guru, Kelas, Mapel, Pengampu, Periode, Siswa, Wali } from "../../src/lib/store/types";

export const PERIODE_DEMO = "p-2026-ganjil";
const PERIODE_LALU = "p-2025-genap";

/** Pembangkit acak deterministik agar uji selalu sama. */
function acak(benih: number) {
  let s = benih;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function dataDemo(): DataAwal {
  const periode: Periode[] = [
    { id: PERIODE_LALU, tahunAjaran: "2025/2026", semester: "GENAP", aktif: false, mulai: "2026-01-05", selesai: "2026-06-26" },
    { id: PERIODE_DEMO, tahunAjaran: "2026/2027", semester: "GANJIL", aktif: true, mulai: "2026-07-13", selesai: "2026-12-23" },
  ];
  const kelas: Kelas[] = [
    { id: "k-xa", nama: "X Demo A", tingkat: "X", program: "Program Demo 1" },
    { id: "k-xb", nama: "X Demo B", tingkat: "X", program: "Program Demo 2" },
    { id: "k-xia", nama: "XI Demo A", tingkat: "XI", program: "Program Demo 1" },
  ];
  const guru: Guru[] = [
    { id: "g1", nip: "demo.guru1", username: "demo.guru1", nama: "Guru Demo Satu" },
    { id: "g2", nip: "demo.guru2", username: "demo.guru2", nama: "Guru Demo Dua" },
    { id: "g3", nip: "demo.guru3", username: "demo.guru3", nama: "Guru Demo Tiga" },
    { id: "g4", nip: "demo.guru4", username: "demo.guru4", nama: "Guru Demo Empat" },
  ];
  const mapel: Mapel[] = [
    { id: "m-pai", kode: "DM1", nama: "Mapel Demo Agama", kelompok: "Umum", wajib: true, wajibTerkonfirmasi: true, urutan: 1 },
    { id: "m-ind", kode: "DM2", nama: "Mapel Demo Bahasa", kelompok: "Umum", wajib: true, wajibTerkonfirmasi: true, urutan: 2 },
    { id: "m-mtk", kode: "DM3", nama: "Mapel Demo Matematika", kelompok: "Umum", wajib: true, wajibTerkonfirmasi: true, urutan: 3 },
    { id: "m-kej", kode: "DM4", nama: "Mapel Demo Kejuruan", kelompok: "Kejuruan", wajib: true, wajibTerkonfirmasi: true, urutan: 4 },
    { id: "m-pil", kode: "DM5", nama: "Mapel Demo Pilihan", kelompok: "Pilihan", wajib: false, wajibTerkonfirmasi: true, urutan: 5 },
  ];
  const pengampuDasar: [string, string][] = [
    ["m-pai", "g1"], ["m-ind", "g2"], ["m-mtk", "g3"], ["m-kej", "g4"], ["m-pil", "g2"],
  ];
  const pengampu: Pengampu[] = [];
  for (const pid of [PERIODE_LALU, PERIODE_DEMO]) {
    for (const k of kelas) for (const [m, g] of pengampuDasar) pengampu.push({ periodeId: pid, mapelId: m, kelasId: k.id, guruId: g });
  }
  const wali: Wali[] = [
    { periodeId: PERIODE_DEMO, kelasId: "k-xa", guruId: "g1" },
    { periodeId: PERIODE_DEMO, kelasId: "k-xb", guruId: "g3" },
    { periodeId: PERIODE_DEMO, kelasId: "k-xia", guruId: "g4" },
  ];

  const siswa: Siswa[] = [];
  for (const k of kelas) {
    for (let i = 1; i <= 12; i++) {
      const urut = String(i).padStart(2, "0");
      const kode = k.id.replace("k-", "").toUpperCase();
      siswa.push({
        id: `s-${k.id}-${urut}`,
        nis: `demo.${kode.toLowerCase()}${urut}`,
        nisn: null,
        nama: `Siswa Demo ${kode}${urut}`,
        kelasId: k.id,
        status: i === 12 && k.id === "k-xb" ? "PINDAH" : "AKTIF",
      });
    }
  }

  const ambangNilai: Record<string, [number, "KKM" | "KKTP"]> = {
    "m-pai": [75, "KKTP"], "m-ind": [72, "KKTP"], "m-mtk": [70, "KKTP"], "m-kej": [78, "KKTP"], "m-pil": [70, "KKTP"],
  };
  const ambang: Ambang[] = [];
  for (const pid of [PERIODE_LALU, PERIODE_DEMO]) {
    for (const m of mapel) {
      // Satu mapel sengaja tanpa ambang di periode aktif untuk menguji status "ambang belum ditetapkan".
      if (pid === PERIODE_DEMO && m.id === "m-pil") continue;
      const [nilai, istilah] = ambangNilai[m.id]!;
      ambang.push({ periodeId: pid, mapelId: m.id, istilah, nilai, sumber: "DEMO (bukan ketetapan sekolah)" });
    }
  }

  const r = acak(20261219);
  const nilai: Nilai[] = [];
  for (const pid of [PERIODE_LALU, PERIODE_DEMO]) {
    for (const s of siswa) {
      for (const m of mapel) {
        // Di periode aktif: X Demo B mapel kejuruan masih draf, beberapa nilai belum ada.
        if (pid === PERIODE_DEMO && s.id.endsWith("-03") && m.id === "m-mtk") continue;
        const dasar = 64 + Math.floor(r() * 32) + (pid === PERIODE_DEMO ? 1 : 0);
        const status = pid === PERIODE_DEMO && s.kelasId === "k-xb" && m.id === "m-kej" ? "DRAF" : "FINAL";
        nilai.push({
          periodeId: pid,
          siswaId: s.id,
          mapelId: m.id,
          nilaiAkhir: Math.min(100, dasar + Math.round(r() * 100) / 100),
          status,
          diperbaruiOleh: "Data demo",
          diperbaruiPada: pid === PERIODE_DEMO ? "2026-12-10T03:00:00.000Z" : "2026-06-20T03:00:00.000Z",
        });
      }
    }
  }
  // Dua siswa dengan rata-rata identik untuk memperlihatkan peringkat sama.
  for (const m of mapel) {
    const pasang = ["s-k-xa-04", "s-k-xa-05"];
    for (const sid of pasang) {
      const i = nilai.findIndex((n) => n.periodeId === PERIODE_DEMO && n.siswaId === sid && n.mapelId === m.id);
      if (i >= 0) nilai[i] = { ...nilai[i]!, nilaiAkhir: 90.5, status: "FINAL" };
    }
  }

  const ujian: Ujian[] = mapel.map((m, i) => ({
    id: `u-${m.id}`,
    periodeId: PERIODE_DEMO,
    mapelId: m.id,
    nama: "Sumatif Akhir Semester (DEMO)",
    tanggal: `2026-12-0${(i % 5) + 1}`,
  }));
  const catatanUjian: CatatanUjian[] = [
    { id: "cu1", ujianId: "u-m-mtk", siswaId: "s-k-xa-07", status: "TIDAK_IKUT", alasan: "Sakit, surat dokter diserahkan (DEMO)", dicatatOleh: "Guru Demo Tiga", dicatatPada: "2026-12-03T02:00:00.000Z", diperbaruiPada: "2026-12-03T02:00:00.000Z" },
    { id: "cu2", ujianId: "u-m-ind", siswaId: "s-k-xb-02", status: "SUSULAN_DIJADWALKAN", alasan: null, dicatatOleh: "Guru Demo Dua", dicatatPada: "2026-12-02T02:00:00.000Z", diperbaruiPada: "2026-12-05T02:00:00.000Z" },
    { id: "cu3", ujianId: "u-m-kej", siswaId: "s-k-xia-09", status: "BELUM_DIVERIFIKASI", alasan: null, dicatatOleh: "Guru Demo Empat", dicatatPada: "2026-12-04T02:00:00.000Z", diperbaruiPada: "2026-12-04T02:00:00.000Z" },
  ];

  const sumber = "DEMO — bukan jadwal resmi sekolah";
  const agenda: Agenda[] = [
    { id: "a1", periodeId: PERIODE_DEMO, judul: "Sumatif Akhir Semester (DEMO)", kategori: "UJIAN", mulai: "2026-12-01", selesai: "2026-12-05", keterangan: null, dibatalkan: false, sumber },
    { id: "a2", periodeId: PERIODE_DEMO, judul: "Tenggat nilai final (DEMO)", kategori: "TENGGAT_NILAI", mulai: "2026-12-12", selesai: "2026-12-12", keterangan: "Nilai akhir dikunci guru mapel.", dibatalkan: false, sumber },
    { id: "a3", periodeId: PERIODE_DEMO, judul: "Ujian susulan & remedial (DEMO)", kategori: "REMEDIAL_SUSULAN", mulai: "2026-12-08", selesai: "2026-12-10", keterangan: null, dibatalkan: false, sumber },
    { id: "a4", periodeId: PERIODE_DEMO, judul: "Review rapor Kepala Sekolah (DEMO)", kategori: "REVIEW_RAPOR", mulai: "2026-12-14", selesai: "2026-12-16", keterangan: null, dibatalkan: false, sumber },
    { id: "a5", periodeId: PERIODE_DEMO, judul: "Pembagian rapor (DEMO)", kategori: "PEMBAGIAN_RAPOR", mulai: "2026-12-19", selesai: "2026-12-19", keterangan: null, dibatalkan: false, sumber },
    { id: "a6", periodeId: PERIODE_DEMO, judul: "Awal semester genap (DEMO)", kategori: "LAINNYA", mulai: "2027-01-04", selesai: "2027-01-04", keterangan: null, dibatalkan: false, sumber },
    { id: "a7", periodeId: PERIODE_DEMO, judul: "Asesmen tengah semester (DEMO)", kategori: "UJIAN", mulai: "2026-09-28", selesai: "2026-10-02", keterangan: null, dibatalkan: false, sumber },
  ];

  return {
    periode, kelas, guru, mapel, siswa, pengampu, wali, ambang, nilai, ujian, catatanUjian, agenda,
    raporKelas: [
      { periodeId: PERIODE_LALU, kelasId: "k-xa", status: "TERBIT", diperbaruiPada: "2026-06-26T03:00:00.000Z" },
      { periodeId: PERIODE_LALU, kelasId: "k-xb", status: "TERBIT", diperbaruiPada: "2026-06-26T03:00:00.000Z" },
      { periodeId: PERIODE_LALU, kelasId: "k-xia", status: "TERBIT", diperbaruiPada: "2026-06-26T03:00:00.000Z" },
    ],
  };
}
