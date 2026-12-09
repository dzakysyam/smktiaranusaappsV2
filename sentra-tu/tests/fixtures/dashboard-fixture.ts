/**
 * Fixture sintetis 40 baris untuk tes Beranda. Bukan data sekolah.
 * Berisi tiga antrean yang menunggu lama, dua laporan gagal terkirim,
 * satu baris tanpa tanggal (field opsional kosong), dan pembayaran campuran.
 */
import type { Letter, Report } from "../../src/lib/workflow";
import type { PaymentPoint, RowMeta } from "../../src/lib/dashboard-model";

export const fixtureNow = "2026-12-07T10:00:00+07:00";
const at = (date: string, time = "09:00") => `${date}T${time}:00+07:00`;

const letterStatus: Letter["status"][] = ["DRAFT", "SUBMITTED", "VERIFIED"];
export const fixtureLetters: Letter[] = Array.from({ length: 28 }, (_, i) => ({
  id: `fx-surat-${i + 1}`,
  subject: `Surat sintetis ${i + 1}`,
  recipient: i % 2 ? "Komite sekolah" : "Orang tua dan wali",
  authorId: "fx-petugas",
  status: letterStatus[i % 3],
}));

const reportPlan: [Report["status"], Report["syncStatus"]][] = [
  ["SUBMITTED", "FAILED"],
  ["SUBMITTED", "FAILED"],
  ["REVISION", "SENT"],
  ["SUBMITTED", "PENDING"],
  ["APPROVED", "SENT"],
  ["APPROVED", "SENT"],
  ["DRAFT", "LOCAL"],
  ["DRAFT", "LOCAL"],
  ["APPROVED", "SENT"],
  ["SUBMITTED", "SENT"],
  ["APPROVED", "SENT"],
  ["DRAFT", "LOCAL"],
];
export const fixtureReports: Report[] = reportPlan.map(([status, syncStatus], i) => ({
  id: `fx-laporan-${i + 1}`,
  authorId: "fx-petugas",
  version: 1 + (i % 2),
  status,
  syncStatus,
  summary: { verifiedLetters: i, submittedLetters: i + 1 },
  feedback: status === "REVISION" ? "Lengkapi rekap bulan berjalan" : undefined,
}));

/** Tanggal per baris. fx-surat-28 sengaja tidak punya tanggal. */
export const fixtureRowMeta: Record<string, RowMeta> = {};
fixtureLetters.forEach((l, i) => {
  if (i === 27) return;
  const day = new Date(Date.UTC(2026, 11, 7 - (i % 20)));
  fixtureRowMeta[l.id] = { updatedAt: at(day.toISOString().slice(0, 10)) };
});
// Tiga antrean yang menunggu lama (lebih dari dua minggu).
fixtureRowMeta["fx-surat-2"] = { updatedAt: at("2026-11-12") };
fixtureRowMeta["fx-surat-5"] = { updatedAt: at("2026-11-15") };
fixtureRowMeta["fx-surat-8"] = { updatedAt: at("2026-11-18") };
fixtureReports.forEach((r, i) => {
  const day = new Date(Date.UTC(2026, 11, 6 - i));
  fixtureRowMeta[r.id] = { updatedAt: at(day.toISOString().slice(0, 10), "14:00"), label: `Laporan TU sintetis ${i + 1}` };
});

export const fixturePayments: PaymentPoint[] = [
  { id: "fp1", amount: 250_000, status: "DITERIMA", paidAt: at("2026-12-07", "08:30") },
  { id: "fp2", amount: 500_000, status: "VERIFIED", paidAt: at("2026-12-07", "09:15") },
  { id: "fp3", amount: 300_000, status: "DITERIMA", paidAt: at("2026-12-03") },
  { id: "fp4", amount: 250_000, status: "PENDING", paidAt: at("2026-12-01") },
  { id: "fp5", amount: 400_000, status: "DITERIMA", paidAt: at("2026-12-01") },
  { id: "fp6", amount: 250_000, status: "DIBATALKAN", paidAt: at("2026-11-30") },
  { id: "fp7", amount: 600_000, status: "DITERIMA", paidAt: at("2026-11-26") },
];
