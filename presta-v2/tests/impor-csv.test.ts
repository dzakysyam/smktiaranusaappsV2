import test from "node:test";
import assert from "node:assert/strict";
import {
  buatTemplateCsv,
  parseCsvTabel,
  rencanakanImporKelasCsv,
  rencanakanImporPetugasCsv,
  rencanakanImporSiswaCsv,
} from "../src/lib/impor/csv-impor";

test("Template CSV PRESTA menggunakan header bersih tanpa baris data demo", () => {
  const tplSiswa = buatTemplateCsv("siswa");
  assert.ok(tplSiswa.content.startsWith("\uFEFFNIS;"));
  assert.equal(parseCsvTabel(tplSiswa.content).rows.length, 0);

  const tplPetugas = buatTemplateCsv("petugas");
  assert.equal(parseCsvTabel(tplPetugas.content).rows.length, 0);

  const tplKelas = buatTemplateCsv("kelas");
  assert.equal(parseCsvTabel(tplKelas.content).rows.length, 0);
});

test("Parser CSV siswa, petugas, dan kelas memvalidasi duplikat dan karakter", () => {
  const csvSiswa = [
    "NIS;Nama Lengkap;Jenis Kelamin (L/P);Kelas;Status",
    "2627.10.001;Siswa Pertama;L;x tjkt 1;AKTIF",
    "2627.10.001;Duplikat NIS;P;X TJKT 1;AKTIF",
    "X;Nama Terlalu Pendek NIS;L;X MPLB 1;AKTIF",
    "2627.10.002;Siswa Kedua;Perempuan;X MPLB 1;LULUS",
  ].join("\n");

  const rSiswa = rencanakanImporSiswaCsv(csvSiswa);
  assert.equal(rSiswa.baris.length, 2);
  assert.deepEqual(rSiswa.kelasUnik, ["X MPLB 1", "X TJKT 1"]);
  assert.equal(rSiswa.baris[1]?.jenisKelamin, "P");
  assert.equal(rSiswa.baris[1]?.status, "LULUS");
  assert.equal(rSiswa.peringatan.length, 2);

  const rKelas = rencanakanImporKelasCsv("Nama Kelas;Username Wali Kelas;Aktif\nX MPLB 1;yulies;YA");
  assert.equal(rKelas.baris[0]?.waliUsername, "yulies");
  assert.equal(rKelas.baris[0]?.aktif, true);

  const rPetugas = rencanakanImporPetugasCsv(
    "Username Humanis;Nama Lengkap;Peran;Sekretaris Kelas;Aktif\npiket;Guru Piket;piket;;YA\nsafa;Sekretaris Kelas;sekretaris;X TJKT 1;YA",
  );
  assert.equal(rPetugas.baris[0]?.piket, true);
  assert.equal(rPetugas.baris[1]?.sekretarisKelasNama, "X TJKT 1");
});

test("PRE-01: NIS kosong tidak diisi dari kolom Jenis Kelamin", () => {
  const csv = ["NIS;Nama Lengkap;Jenis Kelamin (L/P);Kelas;Status (AKTIF/LULUS/KELUAR)", ";Budi Uji;Perempuan;X TJKT 1;AKTIF", "2627.10.001.0001;Sari Uji;P;X TJKT 1;AKTIF"].join("\n");
  const r = rencanakanImporSiswaCsv(csv);
  assert.equal(r.baris.length, 1);
  assert.equal(r.baris[0]!.nis, "2627.10.001.0001");
  assert.ok(r.peringatan.some((p) => p.includes("NIS atau Nama kosong")));
});
