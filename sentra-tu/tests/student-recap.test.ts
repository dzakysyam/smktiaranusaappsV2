import test from "node:test";
import assert from "node:assert/strict";
import { buildAllStudentsArrears, buildStudentRecap } from "../src/lib/student-recap";

test("Rekap satu murid: ringkasan per jenis, grid SPP 12 bulan berurutan, label tunggakan kelas lama", () => {
  const recap = buildStudentRecap(
    {
      id: "s1",
      nis: "20251001",
      nama: "Murid Naik Kelas",
      angkatan: 2025,
      jurusan: "TJKT",
      tingkat: 11,
      rombel: "XI TJKT 1",
      status: "AKTIF",
    },
    [
      {
        id: "c-pangkal",
        jenis: "PANGKAL",
        period: "PANGKAL-2025",
        tahunAjaran: "2025/2026",
        tingkatSaatTerbit: 10,
        amount: 1_000_000,
        paid: 400_000,
        pending: 0,
      },
      {
        id: "c-spp-jul25",
        jenis: "SPP",
        period: "2025-07",
        tahunAjaran: "2025/2026",
        tingkatSaatTerbit: 10,
        amount: 250_000,
        paid: 250_000,
        pending: 0,
      },
      {
        id: "c-spp-agu25",
        jenis: "SPP",
        period: "2025-08",
        tahunAjaran: "2025/2026",
        tingkatSaatTerbit: 10,
        amount: 250_000,
        paid: 0,
        pending: 0,
      },
      {
        id: "c-spp-jul26",
        jenis: "SPP",
        period: "2026-07",
        tahunAjaran: "2026/2027",
        tingkatSaatTerbit: 11,
        amount: 275_000,
        paid: 0,
        pending: 0,
      },
      {
        id: "c-keg-26",
        jenis: "KEGIATAN",
        period: "2026/2027",
        tahunAjaran: "2026/2027",
        tingkatSaatTerbit: 11,
        amount: 500_000,
        paid: 500_000,
        pending: 0,
      },
    ],
  );

  assert.equal(recap.totals.billed, 2_275_000);
  assert.equal(recap.totals.paid, 1_150_000);
  assert.equal(recap.totals.remaining, 1_125_000);
  assert.equal(recap.byJenis.find(j => j.jenis === "PANGKAL")?.status, "Sebagian");
  assert.equal(recap.byJenis.find(j => j.jenis === "KEGIATAN")?.status, "Lunas");
  assert.equal(recap.sppGrids.length, 2);
  assert.equal(recap.sppGrids[0].tahunAjaran, "2025/2026");
  assert.equal(recap.sppGrids[0].months.length, 12);
  assert.equal(recap.sppGrids[0].months[0].status, "Lunas");
  assert.equal(recap.sppGrids[0].months[1].status, "Belum bayar");
  assert.equal(recap.carriedOverArrears.some(a => a.label === "Tunggakan kelas 10"), true);
});

test("Rekap tunggakan semua murid: filter status LULUS masih menunggak & urut dari total terbesar", () => {
  const rows = buildAllStudentsArrears([
    {
      student: { id: "s1", nis: "20260001", nama: "Kecil", angkatan: 2026, jurusan: "TJKT", tingkat: 10, rombel: "X TJKT 1", status: "AKTIF" },
      charges: [{ id: "c1", jenis: "SPP", period: "2026-07", tahunAjaran: "2026/2027", tingkatSaatTerbit: 10, amount: 250_000, paid: 0, pending: 0 }],
    },
    {
      student: { id: "s2", nis: "20240001", nama: "Alumni Menunggak", angkatan: 2024, jurusan: "MPLB", tingkat: 12, rombel: "XII MPLB 1", status: "LULUS" },
      charges: [
        { id: "c2", jenis: "PANGKAL", period: "PANGKAL-2024", tahunAjaran: "2024/2025", tingkatSaatTerbit: 10, amount: 1_000_000, paid: 0, pending: 0 },
        { id: "c3", jenis: "KEGIATAN", period: "2025/2026", tahunAjaran: "2025/2026", tingkatSaatTerbit: 11, amount: 500_000, paid: 0, pending: 0 },
      ],
    },
    {
      student: { id: "s3", nis: "20260002", nama: "Lunas Semua", angkatan: 2026, jurusan: "TJKT", tingkat: 10, rombel: "X TJKT 1", status: "AKTIF" },
      charges: [{ id: "c4", jenis: "SPP", period: "2026-07", tahunAjaran: "2026/2027", tingkatSaatTerbit: 10, amount: 250_000, paid: 250_000, pending: 0 }],
    },
  ]);

  assert.equal(rows.rows.length, 2);
  assert.equal(rows.rows[0].nis, "20240001");
  assert.equal(rows.rows[0].totalArrears, 1_500_000);
  assert.equal(rows.rows[1].sppMonthsDue, 1);
  assert.equal(rows.totals.totalArrears, 1_750_000);
});
