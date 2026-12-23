import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pecahNamaKelas, rencanakanDryRunMigrasi, rencanakanImporEraport } from "../src/lib/impor/eraport-lama";

// Dump SINTETIS meniru struktur tabel eRapor PHP lama (bukan data sekolah).
const DUMP = `
INSERT INTO \`sekolah\` (\`id\`, \`nama_asesmen\`, \`nama_sekolah\`, \`nama_kepala_sekolah\`, \`tanda_tangan_kepsek\`, \`tahun_pelajaran\`, \`semester\`, \`alamat_sekolah\`, \`nrks\`, \`kkm_kktp\`, \`updated_at\`) VALUES
(1, 'Sumatif', 'Sekolah Uji', 'Kepala Uji', NULL, '2026/2027', 'Ganjil', 'Alamat', NULL, 75, NULL);
INSERT INTO \`guru\` (\`id\`, \`nip\`, \`nama_guru\`, \`username\`, \`created_at\`) VALUES
(1, '111', 'Guru Uji A', 'gurua', NULL), (2, NULL, 'Guru Uji B', 'gurub', NULL);
INSERT INTO \`mata_pelajaran\` (\`id\`, \`kode_mapel\`, \`kelompok_mapel\`, \`tingkat_jurusan\`, \`nama_mapel\`, \`guru_id\`, \`kelompok\`, \`is_sub\`, \`urutan\`) VALUES
(10, 'A1', 'Mata Pelajaran Umum', 'X UJI', 'Mapel Uji Satu', 1, 'A', 0, 1),
(11, 'B1', 'Mata Pelajaran Pilihan', 'X UJI', 'Mapel Uji Pilihan', 2, 'B', 0, 2),
(12, NULL, 'Mata Pelajaran Umum', 'XI UJI', 'Mapel Tanpa Guru', NULL, 'A', 0, 3);
INSERT INTO \`siswa\` (\`id\`, \`nis\`, \`nisn\`, \`nama_siswa\`, \`kelas\`, \`fase\`, \`created_at\`) VALUES
(1, 'UJI.001', '', 'Siswa Uji 1', 'X UJI 1', 'E', NULL),
(2, 'UJI.002', '9', 'Siswa Uji 2', 'X UJI 1', 'E', NULL),
(3, 'uji.001', '', 'Duplikat', 'X UJI 2', 'E', NULL),
(4, '', '', 'Tanpa NIS', 'X UJI 2', 'E', NULL);
INSERT INTO \`wali_kelas\` (\`id\`, \`guru_id\`, \`kelas\`) VALUES (1, 1, 'X UJI 1'), (2, 2, 'X UJI 2');
INSERT INTO \`nilai\` (\`id\`, \`siswa_id\`, \`mapel_id\`, \`nilai_akhir\`) VALUES
(1, 1, 10, 80.50), (2, 2, 10, 0.00), (3, 1, 99, 70.00), (4, 2, 11, 66.666);
`;

describe("impor eRapor lama", () => {
  const r = rencanakanImporEraport(DUMP);
  it("membaca periode dan menolak KKM global", () => {
    assert.deepEqual(r.periode, { id: "p-2026-2027-ganjil", tahunAjaran: "2026/2027", semester: "GANJIL" });
    assert.ok(r.peringatan.some((p) => p.includes("KKM/KKTP global")));
  });
  it("siswa dikunci lewat NIS; ganda dan kosong dilewati", () => {
    assert.deepEqual(r.siswa.map((s) => s.nis), ["UJI.001", "UJI.002"]);
    assert.ok(r.peringatan.some((p) => p.includes("NIS ganda")));
    assert.ok(r.peringatan.some((p) => p.includes("tanpa NIS")));
  });
  it("nilai 0.00 bawaan menjadi kosong, nilai yatim dilewati, dua desimal", () => {
    assert.deepEqual(r.nilai, [
      { siswaNis: "UJI.001", mapelLegacyId: 10, nilaiAkhir: 80.5 },
      { siswaNis: "UJI.002", mapelLegacyId: 10, nilaiAkhir: null },
      { siswaNis: "UJI.002", mapelLegacyId: 11, nilaiAkhir: 66.67 },
    ]);
  });
  it("pengampu mengikuti awalan tingkat_jurusan seperti kueri lama", () => {
    assert.deepEqual(
      r.pengampu.map((p) => `${p.mapelLegacyId}:${p.kelasNama}`).sort(),
      ["10:X UJI 1", "10:X UJI 2", "11:X UJI 1", "11:X UJI 2"],
    );
    assert.equal(r.mapel.find((m) => m.legacyId === 11)!.wajib, false);
    assert.equal(r.wali.length, 2);
  });
  it("nama kelas dipecah menjadi tingkat dan program", () => {
    assert.deepEqual(pecahNamaKelas("XI TJKT 2"), { tingkat: "XI", program: "TJKT" });
    assert.deepEqual(pecahNamaKelas("Kelas Khusus"), { tingkat: "Tanpa tingkat", program: "Kelas Khusus" });
  });
  it("dry run migrasi menghitung kecocokan SSO, kelas, wali, konflik, dan aturan resolusi", () => {
    const d = rencanakanDryRunMigrasi(DUMP, {
      ssoGuruUsernames: ["gurua"],
      existingGuru: [{ legacyId: 1, nip: "111", username: "gurua" }],
      existingKelasNama: ["X UJI 1"],
      existingPeriodeIds: ["p-2026-2027-ganjil"],
      existingWaliKeys: ["p-2026-2027-ganjil::x uji 1"],
    });
    assert.deepEqual(d.guru, { baru: 1, cocokSso: 1, diperbarui: 1, duplikat: 0, ditolak: 0 });
    assert.deepEqual(d.kelas, { total: 2, baru: 1, sudahAda: 1 });
    assert.deepEqual(d.wali, { terpetakan: 1, ditolak: 0, konflik: 1 });
    assert.ok(d.konflik.identitas.length >= 1);
    assert.ok(d.konflik.kelas.length >= 1);
    assert.ok(d.konflik.periode.length >= 1);
    assert.ok(d.aturanResolusi.length >= 3);
  });
});
