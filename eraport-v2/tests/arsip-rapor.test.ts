import assert from "node:assert/strict";
import { test } from "node:test";
import { aksiRapor, bangunAktor, dataCetakRaporSiswa, nilaiSaya, pindahkanSiswa } from "../src/lib/layanan";
import { MemoryStore } from "../src/lib/store/memory";
import { dataDemo, PERIODE_DEMO } from "./fixtures/data-uji";

test("kelas di rapor terbit tetap sama sesudah pindah kelas dan ganti semester", async () => {
  const store = new MemoryStore({
    ...dataDemo(),
    raporKelas: [{ periodeId: PERIODE_DEMO, kelasId: "k-xa", status: "DISETUJUI", diperbaruiPada: "2026-12-20T00:00:00Z" }],
  });
  const wali = await bangunAktor(store, { sub: "wali", nama: "Wali", peran: "GURU", nip: "demo.guru1" });
  const ks = await bangunAktor(store, { sub: "ks", nama: "Kepala", peran: "KEPALA_SEKOLAH" });
  const siswa = await bangunAktor(store, { sub: "siswa", nama: "Siswa", peran: "SISWA", nis: "demo.xa01" });
  const opsi = { periodeId: PERIODE_DEMO };
  await aksiRapor(store, wali, { kelasId: "k-xa", aksi: "TERBITKAN" });
  const awal = await dataCetakRaporSiswa(store, siswa, opsi);
  assert.equal(awal.kelas, "X Demo A");
  await pindahkanSiswa(store, ks, { siswaId: siswa.siswaId, keKelasId: "k-xb", alasan: "Pindah program" });
  assert.equal((await nilaiSaya(store, siswa)).siswa.kelas, "X Demo B");
  assert.equal((await dataCetakRaporSiswa(store, siswa, opsi)).kelas, awal.kelas);
  await store.simpanPeriode({
    id: "p-2027-genap", tahunAjaran: "2026/2027", semester: "GENAP", aktif: true,
    mulai: "2027-01-04", selesai: "2027-06-24",
  });
  const cetak = await dataCetakRaporSiswa(store, siswa, opsi);
  assert.equal(cetak.kelas, awal.kelas);
  assert.deepEqual(cetak.baris, awal.baris);
  const riwayat = (await nilaiSaya(store, siswa)).periode.find((row) => row.periode.id === PERIODE_DEMO);
  assert.equal(riwayat?.terbit, true);
  assert.equal(riwayat?.nilai.length, 5);
  assert.equal((await store.daftarRiwayatPerpindahan()).length, 1);
});
