/**
 * Data dummy khusus pengujian LOKAL / STAGING.
 * - Tidak pernah dimuat pada produksi (`NODE_ENV === "production"`).
 * - Seluruh nama memakai identitas sintetis ("Siswa Uji ...", "Guru Uji ...") agar tidak tertukar dengan data asli.
 */
import type { BalasanFeedback, FeedbackUtas, RiwayatFeedback } from "@/domain/feedback";
import type { Agenda } from "@/domain/kalender";
import type { Ambang, Nilai } from "@/domain/nilai";
import type { Notifikasi } from "@/domain/notifikasi";
import type { RaporKelas } from "@/domain/rapor";
import type { RiwayatTindakLanjut, TindakLanjut } from "@/domain/tindak-lanjut";
import type { CatatanUjian, Ujian } from "@/domain/ujian";
import type { DataAwal } from "./memory";
import type { Guru, JadwalPelajaran, Kelas, Mapel, Pengampu, Periode, Siswa, Wali } from "./types";

export const PREFIX_UJI = "uji-";
export const PERIODE_UJI_LALU = "uji-p-2025-genap";
export const PERIODE_UJI_AKTIF = "uji-p-2026-ganjil";

function acak(benih: number) {
  let s = benih;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buatDataUjiLokal(): DataAwal {
  const periode: Periode[] = [
    { id: PERIODE_UJI_LALU, tahunAjaran: "2025/2026", semester: "GENAP", aktif: false, mulai: "2026-01-05", selesai: "2026-06-26" },
    { id: PERIODE_UJI_AKTIF, tahunAjaran: "2026/2027", semester: "GANJIL", aktif: true, mulai: "2026-07-13", selesai: "2026-12-23" },
  ];

  const kelas: Kelas[] = [
    { id: "uji-k-xa", nama: "X Uji A", tingkat: "X", program: "TJKT (Uji)" },
    { id: "uji-k-xb", nama: "X Uji B", tingkat: "X", program: "MPLB (Uji)" },
    { id: "uji-k-xia", nama: "XI Uji A", tingkat: "XI", program: "TJKT (Uji)" },
  ];

  const guru: Guru[] = [
    { id: "uji-g1", nip: "9000000000000004", username: "guru.uji1", nama: "Guru Uji Satu" },
    { id: "uji-g2", nip: "9000000000000014", username: "guru.uji2", nama: "Guru Uji Dua" },
    { id: "uji-g3", nip: "9000000000000024", username: "guru.uji3", nama: "Guru Uji Tiga" },
    { id: "uji-g4", nip: "9000000000000003", username: "bk.uji", nama: "Guru BK Uji" },
  ];

  const mapel: Mapel[] = [
    { id: "uji-m-pai", kode: "UJI-PAI", nama: "Pendidikan Agama (Uji)", kelompok: "Umum", wajib: true, wajibTerkonfirmasi: true, urutan: 1 },
    { id: "uji-m-ind", kode: "UJI-IND", nama: "Bahasa Indonesia (Uji)", kelompok: "Umum", wajib: true, wajibTerkonfirmasi: true, urutan: 2 },
    { id: "uji-m-mtk", kode: "UJI-MTK", nama: "Matematika (Uji)", kelompok: "Umum", wajib: true, wajibTerkonfirmasi: true, urutan: 3 },
    { id: "uji-m-kej", kode: "UJI-KEJ", nama: "Kompetensi Kejuruan (Uji)", kelompok: "Kejuruan", wajib: true, wajibTerkonfirmasi: true, urutan: 4 },
    { id: "uji-m-pil", kode: "UJI-PIL", nama: "Mapel Pilihan (Uji)", kelompok: "Pilihan", wajib: false, wajibTerkonfirmasi: true, urutan: 5 },
  ];

  const pengampuDasar: [string, string][] = [
    ["uji-m-pai", "uji-g1"],
    ["uji-m-ind", "uji-g2"],
    ["uji-m-mtk", "uji-g3"],
    ["uji-m-kej", "uji-g1"],
    ["uji-m-pil", "uji-g2"],
  ];
  const pengampu: Pengampu[] = [];
  for (const pid of [PERIODE_UJI_LALU, PERIODE_UJI_AKTIF]) {
    for (const k of kelas) {
      for (const [m, g] of pengampuDasar) {
        pengampu.push({ periodeId: pid, mapelId: m, kelasId: k.id, guruId: g });
      }
    }
  }

  const wali: Wali[] = [
    { periodeId: PERIODE_UJI_AKTIF, kelasId: "uji-k-xa", guruId: "uji-g1" },
    { periodeId: PERIODE_UJI_AKTIF, kelasId: "uji-k-xb", guruId: "uji-g2" },
    { periodeId: PERIODE_UJI_AKTIF, kelasId: "uji-k-xia", guruId: "uji-g3" },
  ];

  const siswa: Siswa[] = [];
  let nomorGlobal = 1;
  for (const k of kelas) {
    for (let i = 1; i <= 8; i++) {
      const no = String(nomorGlobal++).padStart(2, "0");
      siswa.push({
        id: `uji-s-${no}`,
        nis: `UJI2026${no}`,
        nisn: null,
        nama: `Siswa Uji ${no}`,
        kelasId: k.id,
        status: "AKTIF",
      });
    }
  }
  siswa.push(
    {
      id: "uji-s-25",
      nis: "UJI202625",
      nisn: null,
      nama: "Siswa Uji Nonaktif 25",
      kelasId: "uji-k-xb",
      status: "NONAKTIF",
    },
    {
      id: "uji-s-26",
      nis: "UJI202626",
      nisn: null,
      nama: "Siswa Uji Pindah 26",
      kelasId: "uji-k-xia",
      status: "PINDAH",
    },
    {
      id: "uji-s-demo-01",
      nis: "demo-student-001",
      nisn: "9000000001",
      nama: "Demo Siswa Satu (Uji)",
      kelasId: "uji-k-xia",
      status: "AKTIF",
    },
  );

  const ambangNilai: Record<string, [number, "KKM" | "KKTP"]> = {
    "uji-m-pai": [75, "KKTP"],
    "uji-m-ind": [75, "KKTP"],
    "uji-m-mtk": [72, "KKTP"],
    "uji-m-kej": [78, "KKTP"],
    "uji-m-pil": [70, "KKTP"],
  };
  const ambang: Ambang[] = [];
  for (const pid of [PERIODE_UJI_LALU, PERIODE_UJI_AKTIF]) {
    for (const m of mapel) {
      const [nilai, istilah] = ambangNilai[m.id]!;
      ambang.push({ periodeId: pid, mapelId: m.id, istilah, nilai, sumber: "DATA UJI LOKAL (bukan ketetapan sekolah)" });
    }
  }

  const r = acak(20261221);
  const nilai: Nilai[] = [];
  for (const pid of [PERIODE_UJI_LALU, PERIODE_UJI_AKTIF]) {
    for (const s of siswa) {
      for (const m of mapel) {
        const base = 74 + Math.floor(r() * 22) + (pid === PERIODE_UJI_AKTIF ? 1 : 0);
        nilai.push({
          periodeId: pid,
          siswaId: s.id,
          mapelId: m.id,
          nilaiAkhir: Math.min(99, base + Math.round(r() * 100) / 100),
          status: "FINAL",
          diperbaruiOleh: "Seed Data Uji",
          diperbaruiPada: pid === PERIODE_UJI_AKTIF ? "2026-12-18T08:00:00.000Z" : "2026-06-18T08:00:00.000Z",
        });
      }
    }
  }

  // Variasi peringkat jelas: Siswa Uji 01 tertinggi (95), Siswa Uji 02 & 03 seri (90.5), Siswa Uji 04 di bawah ambang MTK (64) & KEJ (68)
  const setNilai = (sid: string, mid: string, skor: number) => {
    const idx = nilai.findIndex((n) => n.periodeId === PERIODE_UJI_AKTIF && n.siswaId === sid && n.mapelId === mid);
    if (idx >= 0) nilai[idx] = { ...nilai[idx]!, nilaiAkhir: skor, status: "FINAL" };
  };
  for (const m of mapel) {
    setNilai("uji-s-01", m.id, 96);
    setNilai("uji-s-02", m.id, 94.5);
    setNilai("uji-s-03", m.id, 94.5);
  }
  setNilai("uji-s-04", "uji-m-mtk", 64);
  setNilai("uji-s-04", "uji-m-kej", 68);
  setNilai("uji-s-10", "uji-m-mtk", 66);

  const ujian: Ujian[] = [
    { id: "uji-u-mtk", periodeId: PERIODE_UJI_AKTIF, mapelId: "uji-m-mtk", nama: "PAS Matematika (Uji)", tanggal: "2026-12-08" },
    { id: "uji-u-kej", periodeId: PERIODE_UJI_AKTIF, mapelId: "uji-m-kej", nama: "PAS Kejuruan (Uji)", tanggal: "2026-12-10" },
  ];
  const catatanUjian: CatatanUjian[] = [
    {
      id: "uji-cu-1",
      ujianId: "uji-u-mtk",
      siswaId: "uji-s-04",
      status: "SUSULAN_DIJADWALKAN",
      alasan: "Sakit dengan surat keterangan (data uji)",
      dicatatOleh: "Guru Uji Tiga",
      dicatatPada: "2026-12-08T09:00:00.000Z",
      diperbaruiPada: "2026-12-08T09:00:00.000Z",
    },
  ];

  const raporKelas: RaporKelas[] = [
    { periodeId: PERIODE_UJI_AKTIF, kelasId: "uji-k-xa", status: "DIAJUKAN", diperbaruiPada: "2026-12-19T08:00:00.000Z" },
    { periodeId: PERIODE_UJI_AKTIF, kelasId: "uji-k-xb", status: "DISETUJUI", diperbaruiPada: "2026-12-19T09:00:00.000Z" },
    { periodeId: PERIODE_UJI_AKTIF, kelasId: "uji-k-xia", status: "TERBIT", diperbaruiPada: "2026-12-20T08:00:00.000Z" },
  ];

  const agenda: Agenda[] = [
    {
      id: "uji-ag-1",
      periodeId: PERIODE_UJI_AKTIF,
      judul: "Batas akhir finalisasi nilai (Uji)",
      kategori: "TENGGAT_NILAI",
      mulai: "2026-12-21",
      selesai: "2026-12-22",
      keterangan: "Data agenda uji lokal.",
      dibatalkan: false,
      sumber: "DATA UJI LOKAL",
    },
    {
      id: "uji-ag-2",
      periodeId: PERIODE_UJI_AKTIF,
      judul: "Pembagian rapor semester ganjil (Uji)",
      kategori: "PEMBAGIAN_RAPOR",
      mulai: "2026-12-23",
      selesai: "2026-12-23",
      keterangan: "Data agenda uji lokal.",
      dibatalkan: false,
      sumber: "DATA UJI LOKAL",
    },
  ];

  const notifikasi: Notifikasi[] = [
    {
      id: "uji-notif-1",
      eventKey: "uji:rapor-diajukan:uji-k-xa",
      penerimaSub: null,
      penerimaGuruId: null,
      penerimaPeran: "KEPALA_SEKOLAH",
      penerimaSiswaId: null,
      jenis: "RAPOR_DIAJUKAN",
      judul: "Rapor X Uji A menunggu tinjauan",
      ringkasan: "Wali kelas X Uji A mengajukan kesiapan rapor periode 2026/2027 Ganjil untuk ditinjau (data uji lokal).",
      tautan: "/rapor",
      dibacaPada: null,
      dibuatPada: "2026-12-21T07:30:00.000Z",
    },
  ];

  const tindakLanjut: TindakLanjut[] = [
    {
      id: "uji-tl-1",
      periodeId: PERIODE_UJI_AKTIF,
      siswaId: "uji-s-04",
      mapelId: "uji-m-mtk",
      ujianId: "uji-u-mtk",
      sumber: "BAWAH_AMBANG",
      kategori: "REMEDIAL",
      penanggungJawabGuruId: "uji-g3",
      catatan: "Pembinaan remedial aljabar & persamaan kuadrat (Data Uji).",
      rencanaTanggal: "2026-12-22",
      selesaiTanggal: null,
      status: "DIJADWALKAN",
      hasil: null,
      dibuatOleh: "uji-g3",
      dibuatPada: "2026-12-19T08:00:00.000Z",
      diperbaruiPada: "2026-12-19T08:00:00.000Z",
    },
    {
      id: "uji-tl-2",
      periodeId: PERIODE_UJI_AKTIF,
      siswaId: "uji-s-10",
      mapelId: "uji-m-mtk",
      ujianId: null,
      sumber: "BAWAH_AMBANG",
      kategori: "KONSULTASI_AKADEMIK",
      penanggungJawabGuruId: "uji-g2",
      catatan: "Pendampingan belajar terarah bersama wali kelas (Data Uji).",
      rencanaTanggal: "2026-12-20",
      selesaiTanggal: "2026-12-21",
      status: "SELESAI",
      hasil: "Tugas remedial diselesaikan dengan nilai membaik (Data Uji).",
      dibuatOleh: "uji-g3",
      dibuatPada: "2026-12-18T08:00:00.000Z",
      diperbaruiPada: "2026-12-21T09:00:00.000Z",
    },
  ];

  const riwayatTindakLanjut: RiwayatTindakLanjut[] = [
    {
      id: "uji-rtl-1",
      tindakLanjutId: "uji-tl-1",
      statusLama: null,
      statusBaru: "DIJADWALKAN",
      catatan: "Dijadwalkan guru matematika (Data Uji).",
      oleh: "uji-g3",
      olehNama: "Guru Uji Tiga",
      pada: "2026-12-19T08:00:00.000Z",
    },
    {
      id: "uji-rtl-2",
      tindakLanjutId: "uji-tl-2",
      statusLama: "DIJADWALKAN",
      statusBaru: "SELESAI",
      catatan: "Pendampingan tuntas (Data Uji).",
      oleh: "uji-g2",
      olehNama: "Guru Uji Dua",
      pada: "2026-12-21T09:00:00.000Z",
    },
  ];

  const feedbackUtas: FeedbackUtas[] = [
    {
      id: "uji-fb-1",
      periodeId: PERIODE_UJI_AKTIF,
      kelasId: "uji-k-xa",
      mapelId: "uji-m-mtk",
      kategori: "PROSES_RAPOR",
      subjek: "Konfirmasi jadwal remedial kelas X Uji A (Data Uji)",
      pengirimSub: "demo-user-guru",
      pengirimNama: "Guru Uji Satu",
      pengirimPeran: "GURU",
      pengirimGuruId: "uji-g1",
      penerimaPeran: "KEPALA_SEKOLAH",
      penerimaGuruId: null,
      status: "BARU",
      dibuatPada: "2026-12-20T07:00:00.000Z",
      diperbaruiPada: "2026-12-20T07:00:00.000Z",
    },
  ];

  const balasanFeedback: BalasanFeedback[] = [
    {
      id: "uji-bfb-1",
      feedbackId: "uji-fb-1",
      isi: "Mohon izin konfirmasi bahwa susulan PAS Matematika kelas X Uji A dijadwalkan pekan ini sebelum penetapan rapor (Data Uji).",
      olehSub: "demo-user-guru",
      olehNama: "Guru Uji Satu",
      olehPeran: "GURU",
      pada: "2026-12-20T07:00:00.000Z",
    },
  ];

  const riwayatFeedback: RiwayatFeedback[] = [
    {
      id: "uji-rfb-1",
      feedbackId: "uji-fb-1",
      statusLama: null,
      statusBaru: "BARU",
      catatan: "Utas dibuka oleh Guru Uji Satu (Data Uji).",
      olehSub: "demo-user-guru",
      olehNama: "Guru Uji Satu",
      olehPeran: "GURU",
      pada: "2026-12-20T07:00:00.000Z",
    },
  ];

  const jadwal: JadwalPelajaran[] = [
    { id: "uji-jdw-01", periodeId: PERIODE_UJI_AKTIF, kelasNama: "X Uji A", hari: "Senin", jamMulai: "07:00", jamSelesai: "08:30", mapelNama: "Matematika (Uji)", guruNama: "Guru Uji Tiga", ruang: "R.101", diunggahOleh: "Guru Uji Satu", dibuatPada: "2026-12-18T08:00:00.000Z" },
    { id: "uji-jdw-02", periodeId: PERIODE_UJI_AKTIF, kelasNama: "X Uji A", hari: "Senin", jamMulai: "08:45", jamSelesai: "10:15", mapelNama: "Bahasa Indonesia (Uji)", guruNama: "Guru Uji Dua", ruang: "R.101", diunggahOleh: "Guru Uji Satu", dibuatPada: "2026-12-18T08:00:00.000Z" },
    { id: "uji-jdw-03", periodeId: PERIODE_UJI_AKTIF, kelasNama: "X Uji A", hari: "Selasa", jamMulai: "07:00", jamSelesai: "09:15", mapelNama: "Kompetensi Kejuruan (Uji)", guruNama: "Guru Uji Satu", ruang: "Lab TJKT 1", diunggahOleh: "Guru Uji Satu", dibuatPada: "2026-12-18T08:00:00.000Z" },
    { id: "uji-jdw-04", periodeId: PERIODE_UJI_AKTIF, kelasNama: "X Uji A", hari: "Rabu", jamMulai: "07:00", jamSelesai: "08:30", mapelNama: "Pendidikan Agama (Uji)", guruNama: "Guru Uji Satu", ruang: "R.101", diunggahOleh: "Guru Uji Satu", dibuatPada: "2026-12-18T08:00:00.000Z" },
    { id: "uji-jdw-05", periodeId: PERIODE_UJI_AKTIF, kelasNama: "X Uji B", hari: "Senin", jamMulai: "07:00", jamSelesai: "08:30", mapelNama: "Bahasa Indonesia (Uji)", guruNama: "Guru Uji Dua", ruang: "R.102", diunggahOleh: "Guru Uji Dua", dibuatPada: "2026-12-18T08:00:00.000Z" },
    { id: "uji-jdw-06", periodeId: PERIODE_UJI_AKTIF, kelasNama: "X Uji B", hari: "Kamis", jamMulai: "08:45", jamSelesai: "10:15", mapelNama: "Mapel Pilihan (Uji)", guruNama: "Guru Uji Dua", ruang: "R.102", diunggahOleh: "Guru Uji Dua", dibuatPada: "2026-12-18T08:00:00.000Z" },
    { id: "uji-jdw-07", periodeId: PERIODE_UJI_AKTIF, kelasNama: "XI Uji A", hari: "Senin", jamMulai: "07:00", jamSelesai: "08:30", mapelNama: "Kompetensi Kejuruan (Uji)", guruNama: "Guru Uji Satu", ruang: "Lab TJKT 2", diunggahOleh: "Guru Uji Tiga", dibuatPada: "2026-12-18T08:00:00.000Z" },
    { id: "uji-jdw-08", periodeId: PERIODE_UJI_AKTIF, kelasNama: "XI Uji A", hari: "Selasa", jamMulai: "08:45", jamSelesai: "10:15", mapelNama: "Matematika (Uji)", guruNama: "Guru Uji Tiga", ruang: "R.201", diunggahOleh: "Guru Uji Tiga", dibuatPada: "2026-12-18T08:00:00.000Z" },
    { id: "uji-jdw-09", periodeId: PERIODE_UJI_AKTIF, kelasNama: "XI Uji A", hari: "Jumat", jamMulai: "07:30", jamSelesai: "09:00", mapelNama: "Pendidikan Agama (Uji)", guruNama: "Guru Uji Satu", ruang: "R.201", diunggahOleh: "Guru Uji Tiga", dibuatPada: "2026-12-18T08:00:00.000Z" },
  ];

  return {
    periode,
    kelas,
    guru,
    mapel,
    pengampu,
    wali,
    siswa,
    ambang,
    nilai,
    ujian,
    catatanUjian,
    tindakLanjut,
    riwayatTindakLanjut,
    // Kelas saat nilai semester lalu dicatat, terpisah dari kelas siswa saat ini.
    anggotaRapor: siswa.map((s) => ({ periodeId: PERIODE_UJI_LALU, siswaId: s.id, kelasId: s.kelasId })),
    raporKelas,
    feedbackUtas,
    balasanFeedback,
    riwayatFeedback,
    agenda,
    notifikasi,
    jadwal,
  };
}
