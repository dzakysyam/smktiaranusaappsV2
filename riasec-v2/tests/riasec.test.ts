import test from "node:test";
import assert from "node:assert/strict";
import {
  BAKAT_QUESTIONS,
  computeRiasecResult,
  escapeCsvCell,
  getMinatCategory,
  MINAT_QUESTIONS,
  RIASEC_QUESTIONS,
} from "../src/lib/riasec-instrument";
import { mapOidcRolesToRiasecRole, hasPermission } from "../src/lib/rbac";
import { safeReturnPath } from "../src/lib/oidc";
import {
  _resetMemoryStoreForTests,
  DuplicateAssessmentError,
  findAssessmentDraft,
  getBkDashboardData,
  saveAssessmentDraft,
  submitAssessment,
  upsertMasterStudent,
} from "../src/lib/repository";

function buildAnswers(count: number, valueFor: (id: number) => number): Record<number, number> {
  const map: Record<number, number> = {};
  for (let i = 1; i <= count; i++) map[i] = valueFor(i);
  return map;
}

test("Instrumen RIASEC lengkap memuat 40 Minat, 8 Bakat, dan 36 RIASEC", () => {
  assert.equal(MINAT_QUESTIONS.length, 40);
  assert.equal(BAKAT_QUESTIONS.length, 8);
  assert.equal(RIASEC_QUESTIONS.length, 36);
});

test("Perhitungan skor Minat, Bakat, dan Kode Holland sesuai pedoman BK (skala 1-4)", () => {
  const minat = buildAnswers(40, (id) => (id <= 5 ? 4 : id <= 10 ? 3 : id <= 15 ? 2 : 1));
  const bakat = buildAnswers(8, (id) => (id === 2 ? 4 : id === 3 ? 4 : id === 1 ? 3 : 1));
  // R=24, I=18, C=15, A=12, S=6, E=6 -> kode Holland RIC
  const riasec = buildAnswers(36, (id) => {
    if (id <= 6) return 4; // R = 24
    if (id <= 12) return 3; // I = 18
    if (id <= 18) return 2; // A = 12
    if (id <= 24) return 1; // S = 6
    if (id <= 30) return 1; // E = 6
    return id <= 33 ? 3 : 2; // C = 9 + 6 = 15
  });

  const res = computeRiasecResult(minat, bakat, riasec);
  assert.equal(res.minatScores.akademik, 20);
  assert.equal(getMinatCategory(res.minatScores.akademik), "Sangat Tinggi");
  assert.equal(res.minatScores.sains_teknologi, 15);
  assert.equal(getMinatCategory(res.minatScores.sains_teknologi), "Tinggi");
  assert.equal(res.minatScores.seni, 10);
  assert.equal(getMinatCategory(res.minatScores.seni), "Sedang");
  assert.equal(res.minatScores.bahasa, 5);
  assert.equal(getMinatCategory(res.minatScores.bahasa), "Rendah");

  assert.equal(res.hollandCode, "RIC");
  assert.equal(res.dominant, "R");
  assert.equal(res.hasTieInTop3, false);
  assert.deepEqual(res.topTalents, [
    "Logika Matematika",
    "Visual Spasial",
    "Linguistik (Bahasa)",
  ]);
});

test("Skor seri pada 3 besar terdeteksi dan menghasilkan catatan diskusi BK", () => {
  const minat = buildAnswers(40, () => 2);
  const bakat = buildAnswers(8, () => 2);
  const riasec = buildAnswers(36, () => 3); // Semua tipe seri = 18
  const res = computeRiasecResult(minat, bakat, riasec);
  assert.equal(res.hollandCode, "RIA");
  assert.equal(res.hasTieInTop3, true);
  assert.ok(res.tiedNote && res.tiedNote.includes("seri"));
});

test("Aturan 1x per periode & konsistensi penyebut Dashboard BK", async () => {
  _resetMemoryStoreForTests();
  await upsertMasterStudent({ nis: "2627.10.001", nama: "Siswa Satu", kelas: "X TJKT 1", jenisKelamin: "L" });
  await upsertMasterStudent({ nis: "2627.10.002", nama: "Siswa Dua", kelas: "X TJKT 1", jenisKelamin: "P" });
  await upsertMasterStudent({ nis: "2627.10.003", nama: "Siswa Tiga", kelas: "X MPLB 1", jenisKelamin: "P" });

  const payload = {
    nis: "2627.10.001",
    nama: "Siswa Satu",
    kelas: "X TJKT 1",
    jenisKelamin: "L" as const,
    minatAnswers: buildAnswers(40, () => 3),
    bakatAnswers: buildAnswers(8, () => 3),
    riasecAnswers: buildAnswers(36, (id) => (id <= 6 ? 4 : 2)),
    openAnswers: {
      citaCita: "Teknisi Jaringan",
      kegiatanFavorit: "Praktik Lab",
      prestasi: "Juara LKS",
      keterampilan: "Konfigurasi Router",
      dukungan: "Info PKL",
    },
    submittedBySub: "sub-siswa-1",
  };

  await submitAssessment(payload);
  await assert.rejects(() => submitAssessment(payload), DuplicateAssessmentError);

  const dash = await getBkDashboardData();
  assert.equal(dash.totalSiswa, 3);
  assert.equal(dash.sudahAsesmen, 1);
  assert.equal(dash.belumAsesmen, 2);
  assert.equal(dash.classProgress.length, 2);
  const tjkt = dash.classProgress.find((c) => c.kelas === "X TJKT 1");
  assert.equal(tjkt?.belumAsesmen, 1);
  assert.equal(tjkt?.persenBelum, 50);

  const onlyMplb = await getBkDashboardData({ kelas: "X MPLB 1" });
  assert.equal(onlyMplb.totalSiswa, 1);
  assert.equal(onlyMplb.sudahAsesmen, 0);
  assert.equal(onlyMplb.belumAsesmen, 1);
});

test("RBAC, perlindungan CSV injection, dan validasi redirect aman", () => {
  assert.equal(mapOidcRolesToRiasecRole(["SISWA"]), "SISWA");
  assert.equal(mapOidcRolesToRiasecRole(["BK"]), "BK");
  assert.equal(mapOidcRolesToRiasecRole(["KEPALA_SEKOLAH"]), "KEPALA_SEKOLAH");
  assert.equal(mapOidcRolesToRiasecRole(["TATA_USAHA"]), null);

  assert.equal(hasPermission("SISWA", "bk:dashboard"), false);
  assert.equal(hasPermission("BK", "bk:master"), true);
  assert.equal(hasPermission("BK", "bk:detail"), true);
  assert.equal(hasPermission("BK", "bk:export"), true);
  assert.equal(hasPermission("KEPALA_SEKOLAH", "bk:dashboard"), true);
  assert.equal(hasPermission("KEPALA_SEKOLAH", "bk:detail"), true);
  assert.equal(hasPermission("KEPALA_SEKOLAH", "bk:export"), true);
  assert.equal(hasPermission("ADMIN_IT", "bk:master"), true);
  assert.equal(mapOidcRolesToRiasecRole(["ADMIN_IT"]), "ADMIN_IT");
  assert.equal(mapOidcRolesToRiasecRole(["ADMIN"]), null);

  assert.equal(escapeCsvCell("=CMD()"), `"'=CMD()"`);
  assert.equal(escapeCsvCell("+1+1"), `"'+1+1"`);
  assert.equal(escapeCsvCell("Normal"), `"Normal"`);

  assert.equal(safeReturnPath("/bk"), "/bk");
  assert.equal(safeReturnPath("//evil.example"), "/");
  assert.equal(safeReturnPath("https://evil.example"), "/");
});

test("Draf pengisian terisolasi dan tidak dihitung sebagai hasil final di Dashboard BK", async () => {
  _resetMemoryStoreForTests();
  await upsertMasterStudent({ nis: "2627.10.010", nama: "Siswa Draf", kelas: "X TJKT 2", jenisKelamin: "L" });
  await saveAssessmentDraft({
    nis: "2627.10.010",
    nama: "Siswa Draf",
    kelas: "X TJKT 2",
    jenisKelamin: "L",
    currentStep: 2,
    minatAnswers: { 1: 4 },
    bakatAnswers: {},
    riasecAnswers: {},
    openAnswers: { citaCita: "", kegiatanFavorit: "", prestasi: "", keterampilan: "", dukungan: "" },
    ownerSub: "sub-draf",
  });
  const loadedDraft = await findAssessmentDraft("2627.10.010");
  assert.equal(loadedDraft?.currentStep, 2);

  const dash = await getBkDashboardData();
  assert.equal(dash.totalSiswa, 1);
  assert.equal(dash.sudahAsesmen, 0);
  assert.equal(dash.belumAsesmen, 1);
  assert.equal(dash.assessments.length, 0);
});
