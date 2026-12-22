import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

if (process.env.NODE_ENV === "production") {
  throw new Error("Seed data demo dilarang dijalankan di lingkungan produksi");
}
if (process.env.SEED_DEMO !== "true" && process.env.NODE_ENV !== "development") {
  throw new Error("Set SEED_DEMO=true atau NODE_ENV=development untuk menjalankan seed data demo");
}

type DemoStudentSpec = {
  nis: string;
  nama: string;
  jenisKelamin: "L" | "P";
  angkatan: number;
  jurusan: "TJKT" | "MPLB";
  tingkat: 10 | 11 | 12;
  rombel: string;
  status: "AKTIF" | "LULUS" | "KELUAR" | "PINDAH";
  statusReason?: string;
  kontakWali: string;
  profile: "LUNAS" | "CICIL" | "TUNGGAK" | "BAWA_KELAS_10" | "LUNAS_BAYAR_LAMA";
};

const DEMO_STUDENTS: DemoStudentSpec[] = [
  // Kelas 10 - Angkatan 2026 (20 murid, 4 rombel)
  { nis: "DEMO-2601", nama: "Aditya Pratama", jenisKelamin: "L", angkatan: 2026, jurusan: "TJKT", tingkat: 10, rombel: "X TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2601", profile: "LUNAS" },
  { nis: "DEMO-2602", nama: "Nadia Rahmawati", jenisKelamin: "P", angkatan: 2026, jurusan: "TJKT", tingkat: 10, rombel: "X TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2602", profile: "LUNAS" },
  { nis: "DEMO-2603", nama: "Rizky Fauzan", jenisKelamin: "L", angkatan: 2026, jurusan: "TJKT", tingkat: 10, rombel: "X TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2603", profile: "CICIL" },
  { nis: "DEMO-2604", nama: "Putri Wulandari", jenisKelamin: "P", angkatan: 2026, jurusan: "TJKT", tingkat: 10, rombel: "X TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2604", profile: "CICIL" },
  { nis: "DEMO-2605", nama: "Dimas Saputra", jenisKelamin: "L", angkatan: 2026, jurusan: "TJKT", tingkat: 10, rombel: "X TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2605", profile: "TUNGGAK" },

  { nis: "DEMO-2606", nama: "Farhan Hakim", jenisKelamin: "L", angkatan: 2026, jurusan: "TJKT", tingkat: 10, rombel: "X TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2606", profile: "LUNAS" },
  { nis: "DEMO-2607", nama: "Aulia Safitri", jenisKelamin: "P", angkatan: 2026, jurusan: "TJKT", tingkat: 10, rombel: "X TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2607", profile: "LUNAS" },
  { nis: "DEMO-2608", nama: "Bagas Kurniawan", jenisKelamin: "L", angkatan: 2026, jurusan: "TJKT", tingkat: 10, rombel: "X TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2608", profile: "CICIL" },
  { nis: "DEMO-2609", nama: "Intan Permatasari", jenisKelamin: "P", angkatan: 2026, jurusan: "TJKT", tingkat: 10, rombel: "X TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2609", profile: "CICIL" },
  { nis: "DEMO-2610", nama: "Hendra Wijaya", jenisKelamin: "L", angkatan: 2026, jurusan: "TJKT", tingkat: 10, rombel: "X TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2610", profile: "TUNGGAK" },

  { nis: "DEMO-2611", nama: "Siti Aisyah", jenisKelamin: "P", angkatan: 2026, jurusan: "MPLB", tingkat: 10, rombel: "X MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2611", profile: "LUNAS" },
  { nis: "DEMO-2612", nama: "Dewi Lestari", jenisKelamin: "P", angkatan: 2026, jurusan: "MPLB", tingkat: 10, rombel: "X MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2612", profile: "LUNAS" },
  { nis: "DEMO-2613", nama: "Bima Nugroho", jenisKelamin: "L", angkatan: 2026, jurusan: "MPLB", tingkat: 10, rombel: "X MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2613", profile: "CICIL" },
  { nis: "DEMO-2614", nama: "Larasati Ningrum", jenisKelamin: "P", angkatan: 2026, jurusan: "MPLB", tingkat: 10, rombel: "X MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2614", profile: "CICIL" },
  { nis: "DEMO-2615", nama: "Raka Ramadhan", jenisKelamin: "L", angkatan: 2026, jurusan: "MPLB", tingkat: 10, rombel: "X MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2615", profile: "TUNGGAK" },

  { nis: "DEMO-2616", nama: "Fitriani Azzahra", jenisKelamin: "P", angkatan: 2026, jurusan: "MPLB", tingkat: 10, rombel: "X MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2616", profile: "LUNAS" },
  { nis: "DEMO-2617", nama: "Yusuf Hidayat", jenisKelamin: "L", angkatan: 2026, jurusan: "MPLB", tingkat: 10, rombel: "X MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2617", profile: "LUNAS" },
  { nis: "DEMO-2618", nama: "Maya Anggraini", jenisKelamin: "P", angkatan: 2026, jurusan: "MPLB", tingkat: 10, rombel: "X MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2618", profile: "CICIL" },
  { nis: "DEMO-2619", nama: "Rendra Mahendra", jenisKelamin: "L", angkatan: 2026, jurusan: "MPLB", tingkat: 10, rombel: "X MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2619", profile: "CICIL" },
  { nis: "DEMO-2620", nama: "Nabila Khairunnisa", jenisKelamin: "P", angkatan: 2026, jurusan: "MPLB", tingkat: 10, rombel: "X MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2620", profile: "TUNGGAK" },

  // Kelas 11 - Angkatan 2025 (19 murid, 4 rombel, 1 KELUAR)
  { nis: "DEMO-2501", nama: "Fajar Setiawan", jenisKelamin: "L", angkatan: 2025, jurusan: "TJKT", tingkat: 11, rombel: "XI TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2501", profile: "LUNAS" },
  { nis: "DEMO-2502", nama: "Tiara Kusuma", jenisKelamin: "P", angkatan: 2025, jurusan: "TJKT", tingkat: 11, rombel: "XI TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2502", profile: "LUNAS" },
  { nis: "DEMO-2503", nama: "Gilang Permana", jenisKelamin: "L", angkatan: 2025, jurusan: "TJKT", tingkat: 11, rombel: "XI TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2503", profile: "BAWA_KELAS_10" },
  { nis: "DEMO-2504", nama: "Citra Melati", jenisKelamin: "P", angkatan: 2025, jurusan: "TJKT", tingkat: 11, rombel: "XI TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2504", profile: "CICIL" },
  { nis: "DEMO-2505", nama: "Arif Budiman", jenisKelamin: "L", angkatan: 2025, jurusan: "TJKT", tingkat: 11, rombel: "XI TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2505", profile: "LUNAS_BAYAR_LAMA" },

  { nis: "DEMO-2506", nama: "Ilham Maulana", jenisKelamin: "L", angkatan: 2025, jurusan: "TJKT", tingkat: 11, rombel: "XI TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2506", profile: "LUNAS" },
  { nis: "DEMO-2507", nama: "Salsaabila Putri", jenisKelamin: "P", angkatan: 2025, jurusan: "TJKT", tingkat: 11, rombel: "XI TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2507", profile: "CICIL" },
  { nis: "DEMO-2508", nama: "Reza Pahlevi", jenisKelamin: "L", angkatan: 2025, jurusan: "TJKT", tingkat: 11, rombel: "XI TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2508", profile: "BAWA_KELAS_10" },
  { nis: "DEMO-2509", nama: "Dinda Puspita", jenisKelamin: "P", angkatan: 2025, jurusan: "TJKT", tingkat: 11, rombel: "XI TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2509", profile: "TUNGGAK" },
  { nis: "DEMO-2510", nama: "Wahyu Pratama", jenisKelamin: "L", angkatan: 2025, jurusan: "TJKT", tingkat: 11, rombel: "XI TJKT 2", status: "KELUAR", statusReason: "Data Demo: mengundurkan diri ikut orang tua pindah kota", kontakWali: "0812-0000-2510", profile: "CICIL" },

  { nis: "DEMO-2511", nama: "Rina Oktaviani", jenisKelamin: "P", angkatan: 2025, jurusan: "MPLB", tingkat: 11, rombel: "XI MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2511", profile: "LUNAS" },
  { nis: "DEMO-2512", nama: "Anisa Nurhaliza", jenisKelamin: "P", angkatan: 2025, jurusan: "MPLB", tingkat: 11, rombel: "XI MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2512", profile: "LUNAS" },
  { nis: "DEMO-2513", nama: "Yoga Pradana", jenisKelamin: "L", angkatan: 2025, jurusan: "MPLB", tingkat: 11, rombel: "XI MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2513", profile: "BAWA_KELAS_10" },
  { nis: "DEMO-2514", nama: "Kartika Sari", jenisKelamin: "P", angkatan: 2025, jurusan: "MPLB", tingkat: 11, rombel: "XI MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2514", profile: "CICIL" },
  { nis: "DEMO-2515", nama: "Bayu Aji", jenisKelamin: "L", angkatan: 2025, jurusan: "MPLB", tingkat: 11, rombel: "XI MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2515", profile: "TUNGGAK" },

  { nis: "DEMO-2516", nama: "Melisa Handayani", jenisKelamin: "P", angkatan: 2025, jurusan: "MPLB", tingkat: 11, rombel: "XI MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2516", profile: "LUNAS" },
  { nis: "DEMO-2517", nama: "Aldi Firmansyah", jenisKelamin: "L", angkatan: 2025, jurusan: "MPLB", tingkat: 11, rombel: "XI MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2517", profile: "LUNAS_BAYAR_LAMA" },
  { nis: "DEMO-2518", nama: "Sekar Arum", jenisKelamin: "P", angkatan: 2025, jurusan: "MPLB", tingkat: 11, rombel: "XI MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2518", profile: "CICIL" },
  { nis: "DEMO-2519", nama: "Iqbal Ramadhan", jenisKelamin: "L", angkatan: 2025, jurusan: "MPLB", tingkat: 11, rombel: "XI MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2519", profile: "TUNGGAK" },

  // Kelas 12 - Angkatan 2024 (19 murid, 4 rombel, 1 PINDAH, beberapa membawa tunggakan kelas 10)
  { nis: "DEMO-2401", nama: "Taufik Hidayat", jenisKelamin: "L", angkatan: 2024, jurusan: "TJKT", tingkat: 12, rombel: "XII TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2401", profile: "LUNAS" },
  { nis: "DEMO-2402", nama: "Wulan Dari", jenisKelamin: "P", angkatan: 2024, jurusan: "TJKT", tingkat: 12, rombel: "XII TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2402", profile: "LUNAS" },
  { nis: "DEMO-2403", nama: "Andi Kurniawan", jenisKelamin: "L", angkatan: 2024, jurusan: "TJKT", tingkat: 12, rombel: "XII TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2403", profile: "BAWA_KELAS_10" },
  { nis: "DEMO-2404", nama: "Novianti Rahayu", jenisKelamin: "P", angkatan: 2024, jurusan: "TJKT", tingkat: 12, rombel: "XII TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2404", profile: "CICIL" },
  { nis: "DEMO-2405", nama: "Deni Setiadi", jenisKelamin: "L", angkatan: 2024, jurusan: "TJKT", tingkat: 12, rombel: "XII TJKT 1", status: "AKTIF", kontakWali: "0812-0000-2405", profile: "LUNAS_BAYAR_LAMA" },

  { nis: "DEMO-2406", nama: "Hafiz Alfarizi", jenisKelamin: "L", angkatan: 2024, jurusan: "TJKT", tingkat: 12, rombel: "XII TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2406", profile: "LUNAS" },
  { nis: "DEMO-2407", nama: "Shinta Dewi", jenisKelamin: "P", angkatan: 2024, jurusan: "TJKT", tingkat: 12, rombel: "XII TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2407", profile: "BAWA_KELAS_10" },
  { nis: "DEMO-2408", nama: "Eko Prasetyo", jenisKelamin: "L", angkatan: 2024, jurusan: "TJKT", tingkat: 12, rombel: "XII TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2408", profile: "CICIL" },
  { nis: "DEMO-2409", nama: "Mega Puspita", jenisKelamin: "P", angkatan: 2024, jurusan: "TJKT", tingkat: 12, rombel: "XII TJKT 2", status: "AKTIF", kontakWali: "0812-0000-2409", profile: "TUNGGAK" },
  { nis: "DEMO-2410", nama: "Rizal Effendi", jenisKelamin: "L", angkatan: 2024, jurusan: "TJKT", tingkat: 12, rombel: "XII TJKT 2", status: "PINDAH", statusReason: "Data Demo: pindah ke SMK di luar Depok", kontakWali: "0812-0000-2410", profile: "CICIL" },

  { nis: "DEMO-2411", nama: "Indah Permata", jenisKelamin: "P", angkatan: 2024, jurusan: "MPLB", tingkat: 12, rombel: "XII MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2411", profile: "LUNAS" },
  { nis: "DEMO-2412", nama: "Lestari Wulandari", jenisKelamin: "P", angkatan: 2024, jurusan: "MPLB", tingkat: 12, rombel: "XII MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2412", profile: "LUNAS" },
  { nis: "DEMO-2413", nama: "Agung Nugraha", jenisKelamin: "L", angkatan: 2024, jurusan: "MPLB", tingkat: 12, rombel: "XII MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2413", profile: "BAWA_KELAS_10" },
  { nis: "DEMO-2414", nama: "Ratna Sari", jenisKelamin: "P", angkatan: 2024, jurusan: "MPLB", tingkat: 12, rombel: "XII MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2414", profile: "CICIL" },
  { nis: "DEMO-2415", nama: "Galih Prakoso", jenisKelamin: "L", angkatan: 2024, jurusan: "MPLB", tingkat: 12, rombel: "XII MPLB 1", status: "AKTIF", kontakWali: "0812-0000-2415", profile: "TUNGGAK" },

  { nis: "DEMO-2416", nama: "Vina Maharani", jenisKelamin: "P", angkatan: 2024, jurusan: "MPLB", tingkat: 12, rombel: "XII MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2416", profile: "LUNAS" },
  { nis: "DEMO-2417", nama: "Surya Atmaja", jenisKelamin: "L", angkatan: 2024, jurusan: "MPLB", tingkat: 12, rombel: "XII MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2417", profile: "LUNAS_BAYAR_LAMA" },
  { nis: "DEMO-2418", nama: "Anggi Puspitasari", jenisKelamin: "P", angkatan: 2024, jurusan: "MPLB", tingkat: 12, rombel: "XII MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2418", profile: "BAWA_KELAS_10" },
  { nis: "DEMO-2419", nama: "Ferry Gunawan", jenisKelamin: "L", angkatan: 2024, jurusan: "MPLB", tingkat: 12, rombel: "XII MPLB 2", status: "AKTIF", kontakWali: "0812-0000-2419", profile: "TUNGGAK" },

  // Alumni Lulus - Angkatan 2023 (2 murid: 1 lunas, 1 masih membawa tunggakan)
  { nis: "DEMO-2301", nama: "Rahmat Hidayatullah", jenisKelamin: "L", angkatan: 2023, jurusan: "TJKT", tingkat: 12, rombel: "XII TJKT 1", status: "LULUS", statusReason: "Data Demo: lulus tahun ajaran 2025/2026", kontakWali: "0812-0000-2301", profile: "LUNAS" },
  { nis: "DEMO-2302", nama: "Dian Purnamasari", jenisKelamin: "P", angkatan: 2023, jurusan: "MPLB", tingkat: 12, rombel: "XII MPLB 1", status: "LULUS", statusReason: "Data Demo: lulus tahun ajaran 2025/2026 dengan sisa tunggakan", kontakWali: "0812-0000-2302", profile: "TUNGGAK" },
];

type TariffSpec = {
  jenis: "PANGKAL" | "SPP" | "KEGIATAN";
  angkatan: number;
  tingkat: 10 | 11 | 12;
  tahunAjaran: string;
  nominal: number;
  catatan: string;
};

const DEMO_TARIFFS: TariffSpec[] = [
  // Angkatan 2023
  { jenis: "SPP", angkatan: 2023, tingkat: 12, tahunAjaran: "2025/2026", nominal: 210_000, catatan: "Data Demo: SPP kelas 12 angkatan 2023" },
  { jenis: "KEGIATAN", angkatan: 2023, tingkat: 12, tahunAjaran: "2025/2026", nominal: 500_000, catatan: "Data Demo: Kegiatan kelas 12 angkatan 2023" },

  // Angkatan 2024 (2024/2025 -> 2026/2027)
  { jenis: "PANGKAL", angkatan: 2024, tingkat: 10, tahunAjaran: "2024/2025", nominal: 2_250_000, catatan: "Data Demo: Pangkal masuk angkatan 2024" },
  { jenis: "SPP", angkatan: 2024, tingkat: 10, tahunAjaran: "2024/2025", nominal: 225_000, catatan: "Data Demo: SPP kelas 10 angkatan 2024" },
  { jenis: "KEGIATAN", angkatan: 2024, tingkat: 10, tahunAjaran: "2024/2025", nominal: 550_000, catatan: "Data Demo: Kegiatan kelas 10 angkatan 2024" },
  { jenis: "SPP", angkatan: 2024, tingkat: 11, tahunAjaran: "2025/2026", nominal: 225_000, catatan: "Data Demo: SPP kelas 11 angkatan 2024" },
  { jenis: "KEGIATAN", angkatan: 2024, tingkat: 11, tahunAjaran: "2025/2026", nominal: 575_000, catatan: "Data Demo: Kegiatan kelas 11 angkatan 2024" },
  { jenis: "SPP", angkatan: 2024, tingkat: 12, tahunAjaran: "2026/2027", nominal: 225_000, catatan: "Data Demo: SPP kelas 12 angkatan 2024" },
  { jenis: "KEGIATAN", angkatan: 2024, tingkat: 12, tahunAjaran: "2026/2027", nominal: 600_000, catatan: "Data Demo: Kegiatan kelas 12 angkatan 2024" },

  // Angkatan 2025 (2025/2026 -> 2026/2027)
  { jenis: "PANGKAL", angkatan: 2025, tingkat: 10, tahunAjaran: "2025/2026", nominal: 2_400_000, catatan: "Data Demo: Pangkal masuk angkatan 2025" },
  { jenis: "SPP", angkatan: 2025, tingkat: 10, tahunAjaran: "2025/2026", nominal: 240_000, catatan: "Data Demo: SPP kelas 10 angkatan 2025" },
  { jenis: "KEGIATAN", angkatan: 2025, tingkat: 10, tahunAjaran: "2025/2026", nominal: 575_000, catatan: "Data Demo: Kegiatan kelas 10 angkatan 2025" },
  { jenis: "SPP", angkatan: 2025, tingkat: 11, tahunAjaran: "2026/2027", nominal: 240_000, catatan: "Data Demo: SPP kelas 11 angkatan 2025" },
  { jenis: "KEGIATAN", angkatan: 2025, tingkat: 11, tahunAjaran: "2026/2027", nominal: 625_000, catatan: "Data Demo: Kegiatan kelas 11 angkatan 2025" },

  // Angkatan 2026 (2026/2027)
  { jenis: "PANGKAL", angkatan: 2026, tingkat: 10, tahunAjaran: "2026/2027", nominal: 2_600_000, catatan: "Data Demo: Pangkal masuk angkatan 2026" },
  { jenis: "SPP", angkatan: 2026, tingkat: 10, tahunAjaran: "2026/2027", nominal: 250_000, catatan: "Data Demo: SPP kelas 10 angkatan 2026" },
  { jenis: "KEGIATAN", angkatan: 2026, tingkat: 10, tahunAjaran: "2026/2027", nominal: 650_000, catatan: "Data Demo: Kegiatan kelas 10 angkatan 2026" },
];

const SEM_GANJIL_2627 = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];

function tariffAmount(jenis: "PANGKAL" | "SPP" | "KEGIATAN", angkatan: number, tahunAjaran: string): number {
  const hit = DEMO_TARIFFS.find(
    (t) => t.jenis === jenis && t.angkatan === angkatan && t.tahunAjaran === tahunAjaran,
  );
  if (!hit) throw new Error(`Tarif tidak ditemukan: ${jenis} ${angkatan} ${tahunAjaran}`);
  return hit.nominal;
}

function legacyKind(jenis: "PANGKAL" | "SPP" | "KEGIATAN"): string {
  if (jenis === "PANGKAL") return "SPMB";
  if (jenis === "KEGIATAN") return "TAHUNAN";
  return "SPP";
}

function pad5(n: number): string {
  return String(n).padStart(5, "0");
}

async function main() {
  if (process.argv.includes("--reset")) {
    const demoStudents = await db.student.findMany({
      where: { OR: [{ nis: { startsWith: "DEMO-" } }, { createdBy: "seed-demo" }] },
      select: { id: true },
    });
    const studentIds = demoStudents.map((s) => s.id);
    if (studentIds.length > 0) {
      await db.paymentAllocation.deleteMany({ where: { charge: { studentId: { in: studentIds } } } });
      await db.studentPayment.deleteMany({ where: { studentId: { in: studentIds } } });
      await db.studentCharge.deleteMany({ where: { studentId: { in: studentIds } } });
      await db.student.deleteMany({ where: { id: { in: studentIds } } });
    }
    await db.tariffRule.deleteMany({ where: { dibuatOleh: "seed-demo" } });
    await db.staffAssignment.deleteMany({ where: { assignedBy: "seed-demo" } });
    await db.letterEvent.deleteMany({
      where: { letterId: { in: ["11111111-1111-4111-8111-111111111111", "11111111-1111-4111-8111-111111111112"] } },
    });
    await db.outgoingLetter.deleteMany({
      where: { id: { in: ["11111111-1111-4111-8111-111111111111", "11111111-1111-4111-8111-111111111112"] } },
    });
    console.log("Reset data demo SENTRA selesai (hanya data DEMO-/seed-demo yang dihapus).");
    return;
  }

  // 1. Surat keluar contoh sintetis
  const letter1 = await db.outgoingLetter.upsert({
    where: { id: "11111111-1111-4111-8111-111111111111" },
    create: {
      id: "11111111-1111-4111-8111-111111111111",
      subject: "Pemberitahuan jadwal pembayaran SPP semester ganjil 2026/2027",
      recipient: "Orang tua dan wali murid SMK Tiara Nusa",
      authorId: "humanis:nip:9000000000000005",
      status: "VERIFIED",
    },
    update: {
      subject: "Pemberitahuan jadwal pembayaran SPP semester ganjil 2026/2027",
      recipient: "Orang tua dan wali murid SMK Tiara Nusa",
      status: "VERIFIED",
    },
  });

  const letter2 = await db.outgoingLetter.upsert({
    where: { id: "11111111-1111-4111-8111-111111111112" },
    create: {
      id: "11111111-1111-4111-8111-111111111112",
      subject: "Undangan rapat koordinasi persiapan praktik kerja lapangan",
      recipient: "Wali kelas XII TJKT dan XII MPLB",
      authorId: "humanis:nip:9000000000000005",
      status: "SUBMITTED",
    },
    update: {},
  });

  await db.letterEvent.createMany({
    data: [
      {
        id: "22222222-2222-4222-8222-222222222222",
        letterId: letter1.id,
        action: "CREATE",
        actorId: "humanis:nip:9000000000000005",
      },
      {
        id: "22222222-2222-4222-8222-222222222223",
        letterId: letter2.id,
        action: "CREATE",
        actorId: "humanis:nip:9000000000000005",
      },
    ],
    skipDuplicates: true,
  });

  // 2. Penugasan Kepala TU demo (NIP sintetis 9000000000000006)
  await db.staffAssignment.upsert({
    where: { subjectNip_duty: { subjectNip: "9000000000000006", duty: "tu_verifier" } },
    create: {
      subjectNip: "9000000000000006",
      duty: "tu_verifier",
      assignedBy: "seed-demo",
      note: "Data Demo: penugasan Kepala TU sintetis",
    },
    update: {
      active: true,
      revokedAt: null,
      note: "Data Demo: penugasan Kepala TU sintetis",
    },
  });

  // 3. Bersihkan 4 baris murid demo lama (20261001..20241001) bila tidak punya transaksi manual
  const legacyDemoNis = ["20261001", "20261002", "20251001", "20241001"];
  const legacyRows = await db.student.findMany({
    where: { nis: { in: legacyDemoNis }, createdBy: "seed-demo" },
    include: { _count: { select: { charges: true, payments: true } } },
  });
  for (const row of legacyRows) {
    if (row._count.charges === 0 && row._count.payments === 0) {
      await db.student.delete({ where: { id: row.id } });
    }
  }

  // 4. Upsert 17 aturan tarif contoh 2024/2025 - 2026/2027
  for (const t of DEMO_TARIFFS) {
    await db.tariffRule.upsert({
      where: {
        jenis_angkatan_tingkat_tahunAjaran_jurusanKey: {
          jenis: t.jenis,
          angkatan: t.angkatan,
          tingkat: t.tingkat,
          tahunAjaran: t.tahunAjaran,
          jurusanKey: "ALL",
        },
      },
      create: {
        jenis: t.jenis,
        angkatan: t.angkatan,
        tingkat: t.tingkat,
        tahunAjaran: t.tahunAjaran,
        jurusan: null,
        jurusanKey: "ALL",
        nominal: t.nominal,
        dibuatOleh: "seed-demo",
        catatan: t.catatan,
      },
      update: {
        nominal: t.nominal,
        catatan: t.catatan,
      },
    });
  }

  // 5. Upsert 60 murid sintetis + tagihan + pembayaran campuran (idempoten)
  let totalCharges = 0;
  let totalPayments = 0;
  let totalVoided = 0;
  let receiptSeq = 1;

  async function upsertCharge(input: {
    studentId: string;
    studentRef: string;
    jenis: "PANGKAL" | "SPP" | "KEGIATAN";
    period: string;
    tahunAjaran: string;
    tingkatSaatTerbit: number;
    amount: number;
  }) {
    const kind = legacyKind(input.jenis);
    const charge = await db.studentCharge.upsert({
      where: {
        studentRef_kind_period: {
          studentRef: input.studentRef,
          kind,
          period: input.period,
        },
      },
      create: {
        studentRef: input.studentRef,
        studentId: input.studentId,
        kind,
        jenis: input.jenis,
        period: input.period,
        tahunAjaran: input.tahunAjaran,
        tingkatSaatTerbit: input.tingkatSaatTerbit,
        amount: input.amount,
        nominalTerbit: input.amount,
        createdBy: "seed-demo",
      },
      update: {
        studentId: input.studentId,
        jenis: input.jenis,
        tahunAjaran: input.tahunAjaran,
        tingkatSaatTerbit: input.tingkatSaatTerbit,
        amount: input.amount,
        nominalTerbit: input.amount,
      },
    });
    totalCharges += 1;
    return charge;
  }

  async function upsertDemoPayment(input: {
    studentId: string;
    primaryChargeId: string;
    allocations: { chargeId: string; nominal: number }[];
    amount: number;
    reference: string;
    metode: "TUNAI" | "TRANSFER";
    tanggalBayar: Date;
    status: "DITERIMA" | "DIBATALKAN";
    reason?: string;
  }) {
    const receiptNo = `KW/2026/${pad5(receiptSeq)}`;
    receiptSeq += 1;

    const payment = await db.studentPayment.upsert({
      where: { reference: input.reference },
      create: {
        chargeId: input.primaryChargeId,
        studentId: input.studentId,
        amount: input.amount,
        reference: input.reference,
        receiptNo,
        metode: input.metode,
        tanggalBayar: input.tanggalBayar,
        recordedBy: "seed-demo",
        status: input.status,
        verifiedBy: "humanis:nip:9000000000000005",
        voidedBy: input.status === "DIBATALKAN" ? "humanis:nip:9000000000000006" : null,
        reason: input.reason ?? null,
      },
      update: {
        amount: input.amount,
        metode: input.metode,
        tanggalBayar: input.tanggalBayar,
        status: input.status,
        voidedBy: input.status === "DIBATALKAN" ? "humanis:nip:9000000000000006" : null,
        reason: input.reason ?? null,
      },
    });

    if (input.status === "DITERIMA") {
      for (const alloc of input.allocations) {
        await db.paymentAllocation.upsert({
          where: {
            paymentId_chargeId: {
              paymentId: payment.id,
              chargeId: alloc.chargeId,
            },
          },
          create: {
            paymentId: payment.id,
            chargeId: alloc.chargeId,
            nominal: alloc.nominal,
          },
          update: {
            nominal: alloc.nominal,
          },
        });
      }
      totalPayments += 1;
    } else {
      await db.paymentAllocation.deleteMany({ where: { paymentId: payment.id } });
      totalVoided += 1;
    }
    return payment;
  }

  for (let idx = 0; idx < DEMO_STUDENTS.length; idx += 1) {
    const spec = DEMO_STUDENTS[idx];
    const student = await db.student.upsert({
      where: { nis: spec.nis },
      create: {
        nis: spec.nis,
        nama: spec.nama,
        jenisKelamin: spec.jenisKelamin,
        angkatan: spec.angkatan,
        jurusan: spec.jurusan,
        tingkat: spec.tingkat,
        rombel: spec.rombel,
        status: spec.status,
        statusReason: spec.statusReason ?? null,
        statusDate: spec.status === "AKTIF" ? null : new Date("2026-06-20T03:00:00Z"),
        kontakWali: spec.kontakWali,
        studentRef: spec.nis,
        createdBy: "seed-demo",
        updatedBy: "seed-demo",
      },
      update: {
        nama: spec.nama,
        jenisKelamin: spec.jenisKelamin,
        angkatan: spec.angkatan,
        jurusan: spec.jurusan,
        tingkat: spec.tingkat,
        rombel: spec.rombel,
        status: spec.status,
        statusReason: spec.statusReason ?? null,
        kontakWali: spec.kontakWali,
        studentRef: spec.nis,
        deletedAt: null,
      },
    });

    const metode: "TUNAI" | "TRANSFER" = idx % 3 === 0 ? "TRANSFER" : "TUNAI";

    // Kasus alumni LULUS (Angkatan 2023)
    if (spec.status === "LULUS") {
      const sppAmt = tariffAmount("SPP", 2023, "2025/2026");
      const kegAmt = tariffAmount("KEGIATAN", 2023, "2025/2026");
      const cKeg = await upsertCharge({
        studentId: student.id,
        studentRef: spec.nis,
        jenis: "KEGIATAN",
        period: "2025/2026",
        tahunAjaran: "2025/2026",
        tingkatSaatTerbit: 12,
        amount: kegAmt,
      });
      const cMei = await upsertCharge({
        studentId: student.id,
        studentRef: spec.nis,
        jenis: "SPP",
        period: "2026-05",
        tahunAjaran: "2025/2026",
        tingkatSaatTerbit: 12,
        amount: sppAmt,
      });
      const cJun = await upsertCharge({
        studentId: student.id,
        studentRef: spec.nis,
        jenis: "SPP",
        period: "2026-06",
        tahunAjaran: "2025/2026",
        tingkatSaatTerbit: 12,
        amount: sppAmt,
      });
      if (spec.profile === "LUNAS") {
        await upsertDemoPayment({
          studentId: student.id,
          primaryChargeId: cKeg.id,
          allocations: [
            { chargeId: cKeg.id, nominal: kegAmt },
            { chargeId: cMei.id, nominal: sppAmt },
            { chargeId: cJun.id, nominal: sppAmt },
          ],
          amount: kegAmt + sppAmt * 2,
          reference: `DEMO-PAY-${spec.nis}-LULUS`,
          metode: "TRANSFER",
          tanggalBayar: new Date("2026-06-10T03:00:00Z"),
          status: "DITERIMA",
        });
      }
      continue;
    }

    // Kasus murid KELUAR / PINDAH: tagihan hanya Jul-Agu 2026, 1 bulan dibayar
    if (spec.status === "KELUAR" || spec.status === "PINDAH") {
      const sppAmt = tariffAmount("SPP", spec.angkatan, "2026/2027");
      const cJul = await upsertCharge({
        studentId: student.id,
        studentRef: spec.nis,
        jenis: "SPP",
        period: "2026-07",
        tahunAjaran: "2026/2027",
        tingkatSaatTerbit: spec.tingkat,
        amount: sppAmt,
      });
      await upsertCharge({
        studentId: student.id,
        studentRef: spec.nis,
        jenis: "SPP",
        period: "2026-08",
        tahunAjaran: "2026/2027",
        tingkatSaatTerbit: spec.tingkat,
        amount: sppAmt,
      });
      await upsertDemoPayment({
        studentId: student.id,
        primaryChargeId: cJul.id,
        allocations: [{ chargeId: cJul.id, nominal: sppAmt }],
        amount: sppAmt,
        reference: `DEMO-PAY-${spec.nis}-07`,
        metode: "TUNAI",
        tanggalBayar: new Date("2026-07-12T03:00:00Z"),
        status: "DITERIMA",
      });
      continue;
    }

    // Murid AKTIF 2026/2027
    const sppAmt = tariffAmount("SPP", spec.angkatan, "2026/2027");
    const kegAmt = tariffAmount("KEGIATAN", spec.angkatan, "2026/2027");

    // 1. Tagihan tunggakan terbawa dari kelas 10 (untuk profil BAWA_KELAS_10 dan LUNAS_BAYAR_LAMA)
    if (spec.tingkat > 10 && (spec.profile === "BAWA_KELAS_10" || spec.profile === "LUNAS_BAYAR_LAMA")) {
      const taMasuk = `${spec.angkatan}/${spec.angkatan + 1}`;
      const pangkalLama = tariffAmount("PANGKAL", spec.angkatan, taMasuk);
      const sppLama = tariffAmount("SPP", spec.angkatan, taMasuk);
      const cPangkalLama = await upsertCharge({
        studentId: student.id,
        studentRef: spec.nis,
        jenis: "PANGKAL",
        period: `PANGKAL-${spec.angkatan}`,
        tahunAjaran: taMasuk,
        tingkatSaatTerbit: 10,
        amount: pangkalLama,
      });
      const cSppLama = await upsertCharge({
        studentId: student.id,
        studentRef: spec.nis,
        jenis: "SPP",
        period: `${spec.angkatan + 1}-06`,
        tahunAjaran: taMasuk,
        tingkatSaatTerbit: 10,
        amount: sppLama,
      });

      if (spec.profile === "BAWA_KELAS_10") {
        // Baru bayar 60% uang pangkal kelas 10, sisanya terbawa sampai kelas sekarang
        const paidPart = Math.round((pangkalLama * 0.6) / 50_000) * 50_000;
        await upsertDemoPayment({
          studentId: student.id,
          primaryChargeId: cPangkalLama.id,
          allocations: [{ chargeId: cPangkalLama.id, nominal: paidPart }],
          amount: paidPart,
          reference: `DEMO-PAY-${spec.nis}-PKL10`,
          metode: "TRANSFER",
          tanggalBayar: new Date(`${spec.angkatan}-09-14T03:00:00Z`),
          status: "DITERIMA",
        });
      } else {
        // LUNAS_BAYAR_LAMA: pelunasan sisa tunggakan kelas 10 dibayar pada Oktober 2026
        // (masuk ke Penerimaan kas periode Semester Ganjil 2026/2027!)
        const paidOld = Math.round((pangkalLama * 0.7) / 50_000) * 50_000;
        const sisaOld = pangkalLama - paidOld;
        await upsertDemoPayment({
          studentId: student.id,
          primaryChargeId: cPangkalLama.id,
          allocations: [{ chargeId: cPangkalLama.id, nominal: paidOld }],
          amount: paidOld,
          reference: `DEMO-PAY-${spec.nis}-PKL10A`,
          metode: "TUNAI",
          tanggalBayar: new Date(`${spec.angkatan}-08-18T03:00:00Z`),
          status: "DITERIMA",
        });
        await upsertDemoPayment({
          studentId: student.id,
          primaryChargeId: cPangkalLama.id,
          allocations: [
            { chargeId: cPangkalLama.id, nominal: sisaOld },
            { chargeId: cSppLama.id, nominal: sppLama },
          ],
          amount: sisaOld + sppLama,
          reference: `DEMO-PAY-${spec.nis}-LUNAS-LAMA`,
          metode: "TRANSFER",
          tanggalBayar: new Date("2026-10-12T04:15:00Z"),
          status: "DITERIMA",
        });
      }
    }

    // 2. Tagihan Pangkal khusus kelas 10 (Angkatan 2026)
    let cPangkal26: { id: string } | null = null;
    let pangkal26Amt = 0;
    if (spec.tingkat === 10) {
      pangkal26Amt = tariffAmount("PANGKAL", 2026, "2026/2027");
      cPangkal26 = await upsertCharge({
        studentId: student.id,
        studentRef: spec.nis,
        jenis: "PANGKAL",
        period: "PANGKAL-2026",
        tahunAjaran: "2026/2027",
        tingkatSaatTerbit: 10,
        amount: pangkal26Amt,
      });
    }

    // 3. Tagihan Kegiatan 2026/2027
    const cKeg26 = await upsertCharge({
      studentId: student.id,
      studentRef: spec.nis,
      jenis: "KEGIATAN",
      period: "2026/2027",
      tahunAjaran: "2026/2027",
      tingkatSaatTerbit: spec.tingkat,
      amount: kegAmt,
    });

    // 4. Tagihan SPP Semester Ganjil 2026/2027 (Juli - Desember 2026)
    const sppCharges: { id: string; period: string }[] = [];
    for (const m of SEM_GANJIL_2627) {
      const c = await upsertCharge({
        studentId: student.id,
        studentRef: spec.nis,
        jenis: "SPP",
        period: m,
        tahunAjaran: "2026/2027",
        tingkatSaatTerbit: spec.tingkat,
        amount: sppAmt,
      });
      sppCharges.push({ id: c.id, period: m });
    }

    // 5. Pembayaran sesuai profil murid
    if (spec.profile === "LUNAS" || spec.profile === "LUNAS_BAYAR_LAMA") {
      if (cPangkal26) {
        await upsertDemoPayment({
          studentId: student.id,
          primaryChargeId: cPangkal26.id,
          allocations: [{ chargeId: cPangkal26.id, nominal: pangkal26Amt }],
          amount: pangkal26Amt,
          reference: `DEMO-PAY-${spec.nis}-PKL`,
          metode,
          tanggalBayar: new Date("2026-07-14T02:30:00Z"),
          status: "DITERIMA",
        });
      }
      await upsertDemoPayment({
        studentId: student.id,
        primaryChargeId: cKeg26.id,
        allocations: [{ chargeId: cKeg26.id, nominal: kegAmt }],
        amount: kegAmt,
        reference: `DEMO-PAY-${spec.nis}-KEG`,
        metode,
        tanggalBayar: new Date("2026-08-11T03:00:00Z"),
        status: "DITERIMA",
      });
      for (let mIdx = 0; mIdx < sppCharges.length; mIdx += 1) {
        const sc = sppCharges[mIdx];
        const day = String(6 + ((idx + mIdx) % 10)).padStart(2, "0");
        await upsertDemoPayment({
          studentId: student.id,
          primaryChargeId: sc.id,
          allocations: [{ chargeId: sc.id, nominal: sppAmt }],
          amount: sppAmt,
          reference: `DEMO-PAY-${spec.nis}-SPP-${sc.period}`,
          metode: (idx + mIdx) % 2 === 0 ? "TUNAI" : "TRANSFER",
          tanggalBayar: new Date(`${sc.period}-${day}T03:15:00Z`),
          status: "DITERIMA",
        });
      }
    } else if (spec.profile === "CICIL" || spec.profile === "BAWA_KELAS_10") {
      if (cPangkal26) {
        const half = 1_300_000;
        await upsertDemoPayment({
          studentId: student.id,
          primaryChargeId: cPangkal26.id,
          allocations: [{ chargeId: cPangkal26.id, nominal: half }],
          amount: half,
          reference: `DEMO-PAY-${spec.nis}-PKL1`,
          metode,
          tanggalBayar: new Date("2026-07-20T04:00:00Z"),
          status: "DITERIMA",
        });
      }
      // Cicil kegiatan 50%
      const kegHalf = Math.round((kegAmt * 0.5) / 25_000) * 25_000;
      await upsertDemoPayment({
        studentId: student.id,
        primaryChargeId: cKeg26.id,
        allocations: [{ chargeId: cKeg26.id, nominal: kegHalf }],
        amount: kegHalf,
        reference: `DEMO-PAY-${spec.nis}-KEG1`,
        metode: "TUNAI",
        tanggalBayar: new Date("2026-09-09T03:20:00Z"),
        status: "DITERIMA",
      });
      // Bayar SPP Jul-Okt (4 bulan), Nov-Des masih menunggak
      const paidMonths = spec.profile === "BAWA_KELAS_10" ? 3 : 4;
      for (let mIdx = 0; mIdx < paidMonths; mIdx += 1) {
        const sc = sppCharges[mIdx];
        await upsertDemoPayment({
          studentId: student.id,
          primaryChargeId: sc.id,
          allocations: [{ chargeId: sc.id, nominal: sppAmt }],
          amount: sppAmt,
          reference: `DEMO-PAY-${spec.nis}-SPP-${sc.period}`,
          metode,
          tanggalBayar: new Date(`${sc.period}-15T04:00:00Z`),
          status: "DITERIMA",
        });
      }
    } else if (spec.profile === "TUNGGAK") {
      // Hanya bayar 1 bulan pertama (Juli 2026), Agustus-Desember & lainnya belum dibayar
      const firstSpp = sppCharges[0];
      if (idx % 2 === 0) {
        await upsertDemoPayment({
          studentId: student.id,
          primaryChargeId: firstSpp.id,
          allocations: [{ chargeId: firstSpp.id, nominal: sppAmt }],
          amount: sppAmt,
          reference: `DEMO-PAY-${spec.nis}-SPP-${firstSpp.period}`,
          metode: "TUNAI",
          tanggalBayar: new Date("2026-07-22T05:00:00Z"),
          status: "DITERIMA",
        });
      }
    }

    // 6. Empat pembayaran dibatalkan (DIBATALKAN) beserta alasan oleh Kepala TU
    if (
      spec.nis === "DEMO-2603" ||
      spec.nis === "DEMO-2504" ||
      spec.nis === "DEMO-2403" ||
      spec.nis === "DEMO-2613"
    ) {
      const reasonMap: Record<string, string> = {
        "DEMO-2603": "Nominal transfer keliru input, sudah diganti kwitansi baru",
        "DEMO-2504": "Salah pilih nama murid saat pencatatan di loket",
        "DEMO-2403": "Bukti transfer tercatat dua kali pada tanggal yang sama",
        "DEMO-2613": "Wali murid membatalkan setor tunai untuk dicicil minggu depan",
      };
      await upsertDemoPayment({
        studentId: student.id,
        primaryChargeId: sppCharges[1].id,
        allocations: [],
        amount: sppAmt,
        reference: `DEMO-PAY-${spec.nis}-VOID`,
        metode: "TRANSFER",
        tanggalBayar: new Date("2026-11-18T06:30:00Z"),
        status: "DIBATALKAN",
        reason: reasonMap[spec.nis],
      });
    }
  }

  // 6. Sinkronkan nomor urut kwitansi tahun 2026 agar transaksi loket baru tidak bentrok
  const existingSeq = await db.receiptSequence.findUnique({ where: { tahun: 2026 } });
  const targetUrut = Math.max(receiptSeq, existingSeq?.urutTerakhir ?? 0);
  await db.receiptSequence.upsert({
    where: { tahun: 2026 },
    create: { tahun: 2026, urutTerakhir: targetUrut },
    update: { urutTerakhir: targetUrut },
  });

  console.log(
    `Data demo SENTRA siap: ${DEMO_STUDENTS.length} murid, ${DEMO_TARIFFS.length} tarif, ${totalCharges} tagihan, ${totalPayments} pembayaran diterima, ${totalVoided} pembayaran dibatalkan (urut kwitansi 2026: ${targetUrut})`,
  );
}

main().finally(() => db.$disconnect());
