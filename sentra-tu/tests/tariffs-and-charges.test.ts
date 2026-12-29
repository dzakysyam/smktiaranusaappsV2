import test from "node:test";
import assert from "node:assert/strict";
import {
  TariffMemoryStore,
  academicYearMonths,
  correctPublishedCharge,
  generateChargesFromTariffs,
  legacyKindToJenis,
  saveTariffRule,
} from "../src/lib/tariffs";
import type { StudentRecord } from "../src/lib/students";
import type { Actor } from "../src/lib/workflow";

const head: Actor = { subject: "head-1", role: "tu_head" };
const principal: Actor = { subject: "kepsek-1", role: "principal" };
const staff: Actor = { subject: "staff-1", role: "tu_staff" };

function makeStudent(over: Partial<StudentRecord>): StudentRecord {
  const now = new Date();
  return {
    id: over.id ?? "s-1",
    nis: over.nis ?? "20260001",
    nisn: null,
    nama: over.nama ?? "Murid Demo",
    jenisKelamin: "L",
    angkatan: over.angkatan ?? 2026,
    jurusan: over.jurusan ?? "TJKT",
    tingkat: over.tingkat ?? 10,
    rombel: over.rombel ?? "X TJKT 1",
    status: over.status ?? "AKTIF",
    statusReason: null,
    statusDate: over.statusDate ?? null,
    kontakWali: null,
    studentRef: over.studentRef ?? "DEMO-20260001",
    deletedAt: null,
    createdBy: "seed",
    updatedBy: "seed",
    createdAt: now,
    updatedAt: now,
  };
}

test("Pemetaan jenis lama dan rentang 12 bulan tahun ajaran Juli-Juni", () => {
  assert.equal(legacyKindToJenis("SPMB"), "PANGKAL");
  assert.equal(legacyKindToJenis("TAHUNAN"), "KEGIATAN");
  assert.equal(legacyKindToJenis("SPP"), "SPP");
  assert.equal(legacyKindToJenis("PANGKAL"), "PANGKAL");

  const months = academicYearMonths("2026/2027");
  assert.equal(months.length, 12);
  assert.equal(months[0], "2026-07");
  assert.equal(months[5], "2026-12");
  assert.equal(months[6], "2027-01");
  assert.equal(months[11], "2027-06");
});

test("Tarif beda per angkatan, idempoten generate, murid KELUAR dilewati, ubah tarif tidak ubah tagihan terbit", async () => {
  const db = new TariffMemoryStore();
  db.students.push(
    makeStudent({ id: "s10", nis: "20260001", studentRef: "DEMO-S10", angkatan: 2026, tingkat: 10, jurusan: "TJKT" }),
    makeStudent({ id: "s11", nis: "20250001", studentRef: "DEMO-S11", angkatan: 2025, tingkat: 11, jurusan: "MPLB" }),
    makeStudent({ id: "sout", nis: "20260002", studentRef: "DEMO-SOUT", angkatan: 2026, tingkat: 10, status: "KELUAR" }),
  );

  // Staff TU ditolak 403 membuat tarif & generate
  await assert.rejects(
    saveTariffRule(db, staff, { jenis: "SPP", angkatan: 2026, tingkat: 10, tahunAjaran: "2026/2027", nominal: 250_000 }),
    (e: { status?: number }) => e.status === 403,
  );
  await assert.rejects(
    generateChargesFromTariffs(db, staff, { jenis: "SPP", angkatan: 2026, tingkat: 10, tahunAjaran: "2026/2027", mode: "commit" }),
    (e: { status?: number }) => e.status === 403,
  );

  // Tarif berbeda antara angkatan 2026 kelas 10 (250rb) dan angkatan 2025 kelas 11 (225rb)
  const t10 = await saveTariffRule(db, head, {
    jenis: "SPP",
    angkatan: 2026,
    tingkat: 10,
    tahunAjaran: "2026/2027",
    nominal: 250_000,
  });
  assert.equal(t10.applicableStudentCount, 1);

  await saveTariffRule(db, head, {
    jenis: "SPP",
    angkatan: 2025,
    tingkat: 11,
    tahunAjaran: "2026/2027",
    nominal: 225_000,
  });

  // Pratinjau tidak menyimpan ke DB
  const preview = await generateChargesFromTariffs(db, head, {
    jenis: "SPP",
    angkatan: 2026,
    tingkat: 10,
    tahunAjaran: "2026/2027",
    mode: "preview",
  });
  assert.equal(preview.newChargeCount, 12);
  assert.equal(preview.totalNominal, 3_000_000);
  assert.equal(db.charges.length, 0);

  // Commit pertama membuat 12 tagihan (murid KELUAR dilewati)
  const commit1 = await generateChargesFromTariffs(db, head, {
    jenis: "SPP",
    angkatan: 2026,
    tingkat: 10,
    tahunAjaran: "2026/2027",
    mode: "commit",
  });
  assert.equal(commit1.createdCount, 12);
  assert.equal(db.charges.filter(c => c.studentId === "sout").length, 0);

  // Generate ulang: idempoten (0 tagihan baru, 12 dilewati)
  const commit2 = await generateChargesFromTariffs(db, head, {
    jenis: "SPP",
    angkatan: 2026,
    tingkat: 10,
    tahunAjaran: "2026/2027",
    mode: "commit",
  });
  assert.equal(commit2.createdCount, 0);
  assert.equal(commit2.skippedExistingCount, 12);

  // Generate untuk angkatan 2025 kelas 11 menggunakan nominal 225rb
  const commit11 = await generateChargesFromTariffs(db, head, {
    jenis: "SPP",
    angkatan: 2025,
    tingkat: 11,
    tahunAjaran: "2026/2027",
    mode: "commit",
  });
  assert.equal(commit11.createdCount, 12);
  assert.equal(db.charges.find(c => c.studentId === "s11")?.amount, 225_000);

  // Ubah tarif angkatan 2026 menjadi 300rb: tagihan s10 yang sudah terbit TIDAK ikut berubah!
  await saveTariffRule(db, head, {
    jenis: "SPP",
    angkatan: 2026,
    tingkat: 10,
    tahunAjaran: "2026/2027",
    nominal: 300_000,
  });
  assert.equal(db.charges.find(c => c.studentId === "s10")?.amount, 250_000);

  // Pangkal & Kegiatan
  await saveTariffRule(db, head, { jenis: "PANGKAL", angkatan: 2026, tingkat: 10, tahunAjaran: "2026/2027", nominal: 1_500_000 });
  const pangkalRes = await generateChargesFromTariffs(db, head, { jenis: "PANGKAL", angkatan: 2026, tingkat: 10, tahunAjaran: "2026/2027", mode: "commit" });
  assert.equal(pangkalRes.createdCount, 1);

  await saveTariffRule(db, head, { jenis: "KEGIATAN", angkatan: 2026, tingkat: 10, tahunAjaran: "2026/2027", nominal: 600_000 });
  const kegRes = await generateChargesFromTariffs(db, head, { jenis: "KEGIATAN", angkatan: 2026, tingkat: 10, tahunAjaran: "2026/2027", mode: "commit" });
  assert.equal(kegRes.createdCount, 1);

  // Kepala Sekolah juga diperbolehkan mengatur tarif (sesuai /pengaturan)
  const principalTariff = await saveTariffRule(db, principal, {
    jenis: "KEGIATAN",
    angkatan: 2025,
    tingkat: 11,
    tahunAjaran: "2026/2027",
    nominal: 550_000,
  });
  assert.equal(principalTariff.rule.nominal, 550_000);

  // Koreksi tagihan oleh Kepala TU wajib alasan
  const targetCharge = db.charges.find(c => c.jenis === "PANGKAL")!;
  await assert.rejects(
    correctPublishedCharge(db, head, targetCharge.id, { nominal: 1_250_000, reason: "" }),
    (e: { status?: number }) => e.status === 400,
  );
  const corrected = await correctPublishedCharge(db, head, targetCharge.id, {
    nominal: 1_250_000,
    reason: "Penyesuaian khusus disetujui Kepala TU",
  });
  assert.equal(corrected.amount, 1_250_000);
});
