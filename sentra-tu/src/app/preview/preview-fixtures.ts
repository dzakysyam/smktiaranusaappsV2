/**
 * Fixture sintetis khusus pratinjau desain.
 * Berkas ini hanya boleh diimpor oleh rute /preview. Nilai di sini bukan data resmi sekolah.
 */
import type { Actor, Letter, Report } from "@/lib/workflow";
import type { ActivityEntry, PaymentPoint, RowMeta } from "@/lib/dashboard-model";

export const previewActor: Actor = { subject: "Staff TU (pratinjau)", role: "tu_staff" };

const author = "pratinjau-petugas";

const letter = (
  n: number,
  subject: string,
  recipient: string,
  status: Letter["status"],
): Letter => ({ id: `pratinjau-surat-${n}`, subject, recipient, authorId: author, status });

export const previewLetters: Letter[] = [
  letter(1, "Undangan rapat koordinasi semester genap", "Komite sekolah", "SUBMITTED"),
  letter(2, "Permohonan kunjungan industri kelas XI", "Mitra industri", "SUBMITTED"),
  letter(3, "Pemberitahuan jadwal ujian semester", "Orang tua dan wali", "DRAFT"),
  letter(4, "Surat tugas pendampingan lomba kompetensi", "Guru pembina", "VERIFIED"),
  letter(5, "Permohonan pembaruan data pokok pendidikan", "Dinas pendidikan wilayah", "SUBMITTED"),
  letter(6, "Undangan pembagian laporan hasil belajar", "Orang tua dan wali", "VERIFIED"),
  letter(7, "Konfirmasi jadwal praktik kerja lapangan", "Mitra industri", "SUBMITTED"),
  letter(8, "Surat keterangan aktif siswa", "Orang tua pemohon", "VERIFIED"),
  letter(9, "Permohonan peminjaman aula", "Pengurus yayasan", "DRAFT"),
  letter(10, "Pemberitahuan libur akhir semester", "Orang tua dan wali", "VERIFIED"),
  letter(11, "Undangan sosialisasi program beasiswa", "Komite sekolah", "SUBMITTED"),
  letter(12, "Surat rekomendasi magang", "Mitra industri", "VERIFIED"),
  letter(13, "Permohonan perbaikan sarana laboratorium", "Bagian sarana", "DRAFT"),
  letter(14, "Pemberitahuan perubahan jam layanan TU", "Seluruh guru", "VERIFIED"),
];

const report = (
  n: number,
  version: number,
  status: Report["status"],
  syncStatus: Report["syncStatus"],
  verifiedLetters: number,
  submittedLetters: number,
  feedback?: string,
): Report => ({
  id: `pratinjau-laporan-${n}`,
  authorId: author,
  version,
  status,
  syncStatus,
  summary: { verifiedLetters, submittedLetters },
  feedback,
});

export const previewReports: Report[] = [
  report(1, 1, "SUBMITTED", "PENDING", 6, 5),
  report(2, 2, "REVISION", "LOCAL", 5, 4, "Lengkapi rekap surat keluar bulan berjalan"),
  report(3, 1, "APPROVED", "SENT", 4, 2),
  report(4, 2, "SUBMITTED", "FAILED", 5, 3),
  report(5, 1, "DRAFT", "LOCAL", 6, 5),
  report(6, 1, "APPROVED", "SENT", 3, 1),
];

const at = (day: string, time: string) => `2026-11-${day}T${time}:00+07:00`;

export const previewRowMeta: Record<string, RowMeta> = {
  "pratinjau-surat-1": { updatedAt: at("28", "15:20") },
  "pratinjau-surat-2": { updatedAt: at("28", "09:05") },
  "pratinjau-surat-3": { updatedAt: at("27", "16:40") },
  "pratinjau-surat-4": { updatedAt: at("27", "14:30") },
  "pratinjau-surat-5": { updatedAt: at("26", "11:15") },
  "pratinjau-surat-6": { updatedAt: at("26", "08:50") },
  "pratinjau-surat-7": { updatedAt: at("25", "13:25") },
  "pratinjau-surat-8": { updatedAt: at("25", "10:10") },
  "pratinjau-surat-9": { updatedAt: at("24", "15:55") },
  "pratinjau-surat-10": { updatedAt: at("24", "09:30") },
  "pratinjau-surat-11": { updatedAt: at("23", "14:00") },
  "pratinjau-surat-12": { updatedAt: at("21", "11:45") },
  "pratinjau-surat-13": { updatedAt: at("20", "10:20") },
  "pratinjau-surat-14": { updatedAt: at("19", "08:35") },
  "pratinjau-laporan-1": { updatedAt: at("28", "13:05"), label: "Laporan TU Oktober" },
  "pratinjau-laporan-2": { updatedAt: at("27", "16:10"), label: "Laporan TU November" },
  "pratinjau-laporan-3": { updatedAt: at("14", "10:00"), label: "Laporan TU Agustus" },
  "pratinjau-laporan-4": { updatedAt: at("26", "10:40"), label: "Laporan TU September" },
  "pratinjau-laporan-5": { updatedAt: at("28", "08:15"), label: "Laporan TU semester ganjil" },
  "pratinjau-laporan-6": { updatedAt: at("07", "09:00"), label: "Laporan TU Juli" },
};

export const previewActivity: ActivityEntry[] = [
  { id: "a1", at: at("28", "15:20"), text: "Surat rapat koordinasi diajukan untuk diverifikasi", tone: "warning" },
  { id: "a2", at: at("28", "13:05"), text: "Laporan TU Oktober menunggu dikirim ke Humanis", tone: "info" },
  { id: "a3", at: at("27", "16:10"), text: "Laporan TU November dikembalikan untuk revisi", tone: "danger" },
  { id: "a4", at: at("27", "14:30"), text: "Surat tugas pendampingan lomba terverifikasi", tone: "success" },
  { id: "a5", at: at("26", "10:40"), text: "Pengiriman Laporan TU September gagal", tone: "danger" },
  { id: "a6", at: at("26", "08:50"), text: "Surat pembagian laporan hasil belajar terverifikasi", tone: "success" },
  { id: "a7", at: at("14", "10:00"), text: "Laporan TU Agustus disetujui Kepala Sekolah", tone: "success" },
];

export const previewFinance = { pendingCount: 4, verifiedCount: 19, totalCharges: 32 };

/** Waktu acuan pratinjau agar periode berjalan berisi data fixture. */
export const previewNow = at("28", "17:00");

/** Pembayaran sintetis tanpa identitas murid untuk uang masuk dan antrean cek. */
export const previewPayments: PaymentPoint[] = [
  { id: "p1", amount: 350_000, status: "DITERIMA", paidAt: at("28", "09:10") },
  { id: "p2", amount: 250_000, status: "DITERIMA", paidAt: at("27", "10:30") },
  { id: "p3", amount: 1_000_000, status: "VERIFIED", paidAt: at("25", "13:45") },
  { id: "p4", amount: 250_000, status: "PENDING", paidAt: at("24", "11:00") },
  { id: "p5", amount: 500_000, status: "DITERIMA", paidAt: at("20", "08:40") },
  { id: "p6", amount: 250_000, status: "DITERIMA", paidAt: at("18", "14:20") },
  { id: "p7", amount: 750_000, status: "DITERIMA", paidAt: at("11", "09:00") },
  { id: "p8", amount: 250_000, status: "DIBATALKAN", paidAt: at("10", "10:00") },
];
