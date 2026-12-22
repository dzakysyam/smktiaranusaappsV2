import {
  Jurusan,
  JenisKelamin,
  PrismaClient,
  StatusSiswa,
  TingkatPelanggaran,
  TingkatPrestasi,
} from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Seed produksi: hanya data acuan kategori pelanggaran dan prestasi (dari E-Point lama).
 * Kelas, siswa, dan riwayat diisi sekolah lewat aplikasi; tidak ada data contoh di basis data produksi.
 * Data sintetis untuk uji lokal hanya dibuat bila EPOINT_SEED_SYNTHETIC=1 dan bukan produksi.
 */
async function main() {
  const violationCategories = [
    { kode: "KH01", kategori: "Kehadiran (KH)", namaPelanggaran: "Terlambat hadir ke sekolah", tingkat: TingkatPelanggaran.RINGAN, poin: 3 },
    { kode: "KH02", kategori: "Kehadiran (KH)", namaPelanggaran: "Tidak mengikuti pembelajaran tanpa keterangan", tingkat: TingkatPelanggaran.RINGAN, poin: 5 },
    { kode: "SPK01", kategori: "Seragam dan Kerapihan (SPK)", namaPelanggaran: "Tidak memakai seragam sesuai jadwal", tingkat: TingkatPelanggaran.RINGAN, poin: 2 },
    { kode: "SPK02", kategori: "Seragam dan Kerapihan (SPK)", namaPelanggaran: "Atribut sekolah tidak lengkap", tingkat: TingkatPelanggaran.RINGAN, poin: 2 },
    { kode: "KP02", kategori: "Ketertiban Pembelajaran (KP)", namaPelanggaran: "Menggunakan HP tanpa izin guru", tingkat: TingkatPelanggaran.RINGAN, poin: 5 },
    { kode: "KTJ03", kategori: "Kebersihan dan Tanggung Jawab (KTJ)", namaPelanggaran: "Merusak tanaman sekolah", tingkat: TingkatPelanggaran.SEDANG, poin: 10 },
    { kode: "EP01", kategori: "Etika dan Perilaku (EP)", namaPelanggaran: "Berkata kasar atau tidak sopan", tingkat: TingkatPelanggaran.SEDANG, poin: 10 },
    { kode: "EP03", kategori: "Etika dan Perilaku (EP)", namaPelanggaran: "Bullying (perundungan)", tingkat: TingkatPelanggaran.SEDANG, poin: 20 },
    { kode: "KD03", kategori: "Kendaraan (KD)", namaPelanggaran: "Berkendara ugal-ugalan di lingkungan sekolah", tingkat: TingkatPelanggaran.SEDANG, poin: 20 },
    { kode: "PB01", kategori: "Pelanggaran Berat (PB)", namaPelanggaran: "Merokok atau menggunakan vape di lingkungan sekolah", tingkat: TingkatPelanggaran.BERAT, poin: 50 },
  ];

  const violationCatMap = new Map<string, number>();
  for (const v of violationCategories) {
    const saved = await prisma.kategoriPelanggaran.upsert({
      where: { kode: v.kode },
      update: {
        kategori: v.kategori,
        namaPelanggaran: v.namaPelanggaran,
        tingkat: v.tingkat,
        poin: v.poin,
      },
      create: v,
    });
    violationCatMap.set(v.kode, saved.id);
  }

  const achievementCategories = [
    { kode: "PK05", namaPrestasi: "Petugas Upacara Bendera", tingkat: TingkatPrestasi.SEKOLAH, poin: 5 },
    { kode: "PK01", namaPrestasi: "Kehadiran Sempurna dalam 1 Bulan", tingkat: TingkatPrestasi.SEKOLAH, poin: 10 },
    { kode: "PR06", namaPrestasi: "Juara Lomba Tingkat Sekolah", tingkat: TingkatPrestasi.SEKOLAH, poin: 15 },
    { kode: "PR07", namaPrestasi: "Sertifikasi Kompetensi Industri", tingkat: TingkatPrestasi.SEKOLAH, poin: 30 },
    { kode: "PR01", namaPrestasi: "Juara Lomba Kejuruan Tingkat Kota", tingkat: TingkatPrestasi.KABUPATEN_KOTA, poin: 30 },
    { kode: "PR02", namaPrestasi: "Juara Lomba Kejuruan Tingkat Provinsi", tingkat: TingkatPrestasi.PROVINSI, poin: 40 },
  ];

  const achievementCatMap = new Map<string, number>();
  for (const a of achievementCategories) {
    const saved = await prisma.kategoriPrestasi.upsert({
      where: { kode: a.kode },
      update: {
        namaPrestasi: a.namaPrestasi,
        tingkat: a.tingkat,
        poin: a.poin,
      },
      create: a,
    });
    achievementCatMap.set(a.kode, saved.id);
  }

  if (process.argv.includes("--reset")) {
    if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") {
      throw new Error("Reset sintetis ditolak pada produksi");
    }
    const demoStudents = await prisma.siswa.findMany({
      where: { nis: { startsWith: "DEMO-" } },
      select: { id: true },
    });
    const ids = demoStudents.map((s) => s.id);
    if (ids.length > 0) {
      await prisma.riwayatPelanggaran.deleteMany({ where: { siswaId: { in: ids } } });
      await prisma.riwayatPrestasi.deleteMany({ where: { siswaId: { in: ids } } });
      await prisma.siswa.deleteMany({ where: { id: { in: ids } } });
    }
    console.log("Reset data sintetis epoint selesai (hanya siswa DEMO- yang dihapus).");
    return;
  }

  // Data siswa sintetis khusus development dan QA (bukan data asli sekolah)
  if (process.env.EPOINT_SEED_SYNTHETIC === "1") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Seed sintetis ditolak pada produksi");
    }
    await seedSyntheticForLocalTesting(violationCatMap, achievementCatMap);
  }

  console.log("Seed kategori epoint selesai.");
}

async function seedSyntheticForLocalTesting(
  violationCatMap: Map<string, number>,
  achievementCatMap: Map<string, number>,
) {
  const classes = [
    { namaKelas: "X MPLB 1", jurusan: Jurusan.MPLB, waliKelas: "Wali Kelas Sintetis 1" },
    { namaKelas: "XI MPLB 1", jurusan: Jurusan.MPLB, waliKelas: "Wali Kelas Sintetis 2" },
    { namaKelas: "XII MPLB 1", jurusan: Jurusan.MPLB, waliKelas: "Wali Kelas Sintetis 3" },
    { namaKelas: "X TJKT 1", jurusan: Jurusan.TJKT, waliKelas: "Wali Kelas Sintetis 4" },
    { namaKelas: "XI TJKT 1", jurusan: Jurusan.TJKT, waliKelas: "Wali Kelas Sintetis 5" },
    { namaKelas: "XII TJKT 1", jurusan: Jurusan.TJKT, waliKelas: "Wali Kelas Sintetis 6" },
  ];

  const classMap = new Map<string, number>();
  for (const item of classes) {
    const saved = await prisma.kelas.upsert({
      where: { namaKelas: item.namaKelas },
      update: { jurusan: item.jurusan, waliKelas: item.waliKelas },
      create: item,
    });
    classMap.set(item.namaKelas, saved.id);
  }

  const syntheticStudents = [
    { nis: "DEMO-2026-001", nisn: "0099000101", nama: "Peserta Didik Uji 01", kelas: "X MPLB 1", jk: JenisKelamin.P },
    { nis: "DEMO-2026-002", nisn: "0099000102", nama: "Peserta Didik Uji 02", kelas: "X MPLB 1", jk: JenisKelamin.L },
    { nis: "DEMO-2026-003", nisn: "0099000103", nama: "Peserta Didik Uji 03", kelas: "XI MPLB 1", jk: JenisKelamin.P },
    { nis: "DEMO-2026-004", nisn: "0099000104", nama: "Peserta Didik Uji 04", kelas: "XI MPLB 1", jk: JenisKelamin.L },
    { nis: "DEMO-2026-005", nisn: "0099000105", nama: "Peserta Didik Uji 05", kelas: "XII MPLB 1", jk: JenisKelamin.P },
    { nis: "DEMO-2026-006", nisn: "0099000106", nama: "Peserta Didik Uji 06", kelas: "XII MPLB 1", jk: JenisKelamin.L },
    { nis: "DEMO-2026-007", nisn: "0099000107", nama: "Peserta Didik Uji 07", kelas: "X TJKT 1", jk: JenisKelamin.L },
    { nis: "DEMO-2026-008", nisn: "0099000108", nama: "Peserta Didik Uji 08", kelas: "X TJKT 1", jk: JenisKelamin.P },
    { nis: "DEMO-2026-009", nisn: "0099000109", nama: "Peserta Didik Uji 09", kelas: "XI TJKT 1", jk: JenisKelamin.L },
    { nis: "DEMO-2026-010", nisn: "0099000110", nama: "Peserta Didik Uji 10", kelas: "XI TJKT 1", jk: JenisKelamin.P },
    { nis: "DEMO-2026-011", nisn: "0099000111", nama: "Peserta Didik Uji 11", kelas: "XII TJKT 1", jk: JenisKelamin.L },
    { nis: "DEMO-2026-012", nisn: "0099000112", nama: "Peserta Didik Uji 12", kelas: "XII TJKT 1", jk: JenisKelamin.P },
  ];

  const studentMap = new Map<string, number>();
  for (const s of syntheticStudents) {
    const kelasId = classMap.get(s.kelas)!;
    const saved = await prisma.siswa.upsert({
      where: { nis: s.nis },
      update: {
        nama: s.nama,
        nisn: s.nisn,
        kelasId,
        jenisKelamin: s.jk,
        status: StatusSiswa.AKTIF,
      },
      create: {
        nis: s.nis,
        nisn: s.nisn,
        nama: s.nama,
        kelasId,
        jenisKelamin: s.jk,
        status: StatusSiswa.AKTIF,
      },
    });
    studentMap.set(s.nis, saved.id);
  }

  // Isi riwayat sintetis hanya bila masih kosong agar seed tetap idempoten
  const existingViolations = await prisma.riwayatPelanggaran.count();
  if (existingViolations === 0) {
    await prisma.riwayatPelanggaran.createMany({
      data: [
        {
          siswaId: studentMap.get("DEMO-2026-002")!,
          kategoriId: violationCatMap.get("KH01")!,
          tanggal: new Date("2026-11-12"),
          keterangan: "Contoh catatan terlambat (data demo)",
          petugasSub: "demo-user-bk",
          petugasNama: "Demo Guru BK",
          petugasRole: "BK",
        },
        {
          siswaId: studentMap.get("DEMO-2026-002")!,
          kategoriId: violationCatMap.get("SPK01")!,
          tanggal: new Date("2026-11-18"),
          keterangan: "Contoh catatan atribut seragam (data demo)",
          petugasSub: "demo-user-guru",
          petugasNama: "Demo Guru",
          petugasRole: "GURU",
        },
        {
          siswaId: studentMap.get("DEMO-2026-007")!,
          kategoriId: violationCatMap.get("EP03")!,
          tanggal: new Date("2026-11-20"),
          keterangan: "Contoh pembinaan etika sedang (data demo)",
          petugasSub: "demo-user-bk",
          petugasNama: "Demo Guru BK",
          petugasRole: "BK",
        },
        {
          siswaId: studentMap.get("DEMO-2026-007")!,
          kategoriId: violationCatMap.get("PB01")!,
          tanggal: new Date("2026-11-22"),
          keterangan: "Contoh kasus pembinaan intensif (data demo)",
          petugasSub: "demo-user-bk",
          petugasNama: "Demo Guru BK",
          petugasRole: "BK",
        },
        {
          siswaId: studentMap.get("DEMO-2026-009")!,
          kategoriId: violationCatMap.get("KTJ03")!,
          tanggal: new Date("2026-11-24"),
          keterangan: "Contoh pembinaan kebersihan lingkungan (data demo)",
          petugasSub: "demo-user-guru",
          petugasNama: "Demo Guru",
          petugasRole: "GURU",
        },
      ],
    });
  }

  const existingAchievements = await prisma.riwayatPrestasi.count();
  if (existingAchievements === 0) {
    await prisma.riwayatPrestasi.createMany({
      data: [
        {
          siswaId: studentMap.get("DEMO-2026-001")!,
          kategoriId: achievementCatMap.get("PR01")!,
          tanggal: new Date("2026-11-10"),
          keterangan: "Contoh prestasi kompetensi MPLB (data demo)",
          petugasSub: "demo-user-guru",
          petugasNama: "Demo Guru",
          petugasRole: "GURU",
        },
        {
          siswaId: studentMap.get("DEMO-2026-011")!,
          kategoriId: achievementCatMap.get("PR07")!,
          tanggal: new Date("2026-11-16"),
          keterangan: "Contoh sertifikasi jaringan (data demo)",
          petugasSub: "demo-user-bk",
          petugasNama: "Demo Guru BK",
          petugasRole: "BK",
        },
        {
          siswaId: studentMap.get("DEMO-2026-005")!,
          kategoriId: achievementCatMap.get("PK01")!,
          tanggal: new Date("2026-11-25"),
          keterangan: "Contoh apresiasi kehadiran bulanan (data demo)",
          petugasSub: "demo-user-guru",
          petugasNama: "Demo Guru",
          petugasRole: "GURU",
        },
      ],
    });
  }

  console.log("Seed sintetis uji lokal selesai.");
}

main()
  .catch((error) => {
    console.error("Gagal seed epoint:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
