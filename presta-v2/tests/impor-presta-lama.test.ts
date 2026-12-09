import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bacaDump } from "../src/lib/impor/mysql-dump";
import { rencanakanImpor } from "../src/lib/impor/presta-lama";

/** Dump sintetis berskema sama dengan PRESTA lama. Tidak ada data siswa sungguhan. */
const DUMP = `
-- phpMyAdmin SQL Dump
CREATE TABLE \`kelas\` (\`id\` int(11) NOT NULL, \`nama_kelas\` varchar(50) NOT NULL, \`wali_kelas_id\` int(11) DEFAULT NULL, \`sekretaris_id\` int(11) DEFAULT NULL);
INSERT INTO \`kelas\` (\`id\`, \`nama_kelas\`, \`wali_kelas_id\`, \`sekretaris_id\`) VALUES
(1, 'x uji 1', 10, 12),
(2, 'X UJI 2', NULL, NULL);
INSERT INTO \`users\` (\`id\`, \`username\`, \`password\`, \`nama_lengkap\`, \`role\`, \`kelas_id\`, \`siswa_id\`) VALUES
(10, 'Wali.Uji', '$2y$10$abc', 'Wali Sintetis', 'guru', NULL, NULL),
(11, 'piket.uji', '$2y$10$def', 'Piket Sintetis', 'piket', NULL, NULL),
(12, 'sekre.uji', '$2y$10$ghi', 'Sekre Sintetis', 'sekretaris', NULL, 100),
(13, 'admin', '$2y$10$jkl', 'Admin Sintetis', 'admin', NULL, NULL);
INSERT INTO \`siswa\` (\`id\`, \`nis\`, \`nama_siswa\`, \`jenis_kelamin\`, \`status\`, \`kelas_id\`, \`created_at\`, \`updated_at\`) VALUES
(100, 'UJI-001', 'Siswa O\\'Sintetis', 'L', 'Aktif', 1, '2026-07-01 00:00:00', '2026-07-01 00:00:00'),
(101, 'UJI-002', 'Siswa ''Kutip'' Ganda', 'P', 'Lulus', 2, NULL, NULL),
(102, '', 'Tanpa NIS', NULL, 'Aktif', 1, NULL, NULL);
INSERT INTO \`absensi\` (\`id\`, \`siswa_id\`, \`tanggal\`, \`status\`, \`jam_datang\`, \`keterangan\`, \`verified_by\`, \`sekretaris_verified\`, \`sekretaris_verified_at\`, \`guru_verified\`, \`guru_verified_by\`, \`guru_verified_at\`, \`piket_verified\`, \`piket_verified_by\`, \`piket_verified_at\`) VALUES
(1, 100, '2026-09-21', 'Terlambat', '07:12:00', 'Ban bocor; datang (07.12)', NULL, 1, NULL, 1, NULL, NULL, 1, NULL, NULL),
(2, 101, '2026-09-21', 'Belum ada keterangan', NULL, NULL, NULL, 0, NULL, 0, NULL, NULL, 0, NULL, NULL),
(3, 100, '2026-09-22', 'Alfa', NULL, NULL, NULL, 0, NULL, 0, NULL, NULL, 0, NULL, NULL),
(4, 100, '2026-09-22', 'Hadir', '06:50:00', NULL, NULL, 0, NULL, 0, NULL, NULL, 0, NULL, NULL);
INSERT INTO \`verifikasi_kelas\` (\`id\`, \`kelas_id\`, \`tanggal\`, \`sekretaris_id\`, \`sekretaris_at\`, \`guru_id\`, \`guru_at\`, \`piket_id\`, \`piket_at\`, \`status\`) VALUES
(1, 1, '2026-09-21', 12, NULL, 10, NULL, 11, '2026-09-21 08:00:00', 'selesai'),
(2, 2, '2026-09-21', NULL, NULL, NULL, NULL, NULL, NULL, 'draft');
INSERT INTO \`kalender_akademik\` (\`id\`, \`tanggal\`, \`keterangan\`, \`jenis\`) VALUES
(1, '2026-12-25', 'Natal', 'Libur Nasional'),
(2, '2026-10-01', 'PTS', 'Ujian');
INSERT INTO \`activity_logs\` (\`id\`, \`detail\`) VALUES (1, 'teks; dengan titik koma dan \\'kutip\\''), (2, NULL);
`;

describe("impor Presta lama", () => {
  it("pembaca dump menangani escape, kutip ganda, NULL, dan titik koma di dalam string", () => {
    const t = bacaDump(DUMP, ["siswa", "activity_logs"]);
    const s = t.get("siswa")!;
    assert.equal(s[0]!.nama_siswa, "Siswa O'Sintetis");
    assert.equal(s[1]!.nama_siswa, "Siswa 'Kutip' Ganda");
    assert.equal(s[1]!.created_at, null);
    assert.equal(t.get("activity_logs")![0]!.detail, "teks; dengan titik koma dan 'kutip'");
  });

  it("memetakan kelas, siswa, petugas, presensi, finalisasi, dan libur", () => {
    const r = rencanakanImpor(DUMP);
    assert.deepEqual(r.kelas.map((k) => [k.nama, k.waliUsername]), [["X UJI 1", "wali.uji"], ["X UJI 2", null]]);
    assert.equal(r.siswa.length, 2, "siswa tanpa NIS dilewati");
    assert.equal(r.siswa[1]!.status, "LULUS");
    assert.ok(r.peringatan.some((p) => p.includes("tanpa NIS")));
    assert.deepEqual(
      r.petugas.map((p) => [p.username, p.admin, p.piket, p.sekretarisKelasLegacyId]),
      [["piket.uji", false, true, null], ["sekre.uji", false, false, 1], ["admin", true, false, null]],
    );
    assert.equal(r.presensi.length, 2, "Belum ada keterangan tidak diimpor, absensi ganda hanya yang pertama");
    assert.deepEqual(r.presensi[0], { siswaLegacyId: 100, tanggal: "2026-09-21", status: "HADIR", terlambat: true, jamDatang: "07:12", keterangan: "Ban bocor; datang (07.12)" });
    assert.equal(r.presensi[1]!.status, "TANPA_KETERANGAN");
    assert.ok(r.peringatan.some((p) => p.includes("ganda")));
    assert.deepEqual(r.finalisasi, [{ kelasLegacyId: 1, tanggal: "2026-09-21", pada: "2026-09-21 08:00:00" }]);
    assert.deepEqual(r.libur, [{ tanggal: "2026-12-25", keterangan: "Natal" }]);
    assert.equal(r.akunPerluHumanis.length, 4);
    assert.ok(!JSON.stringify(r).includes("$2y$"), "hash kata sandi lama tidak ikut");
  });
});
