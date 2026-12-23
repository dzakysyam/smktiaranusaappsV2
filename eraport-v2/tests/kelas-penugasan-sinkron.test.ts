import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  bangunAktor,
  daftarPenugasan,
  daftarRaporKelas,
  daftarRuangKelas,
  detailRuangKelas,
  GalatLayanan,
  kelolaGuru,
  kelolaPengampu,
  klasemen,
  nilaiSaya,
  pindahkanSiswa,
  simpanRuangKelas,
  sinkronSiswaDariMaster,
  tetapkanWaliKelas,
} from "../src/lib/layanan";
import { MemoryStore } from "../src/lib/store/memory";
import { dataDemo, PERIODE_DEMO } from "./fixtures/data-uji";

let store: MemoryStore;
beforeEach(() => {
  store = new MemoryStore(dataDemo());
});

const adminIt = () => bangunAktor(store, { sub: "sub-admin", nama: "Admin IT", peran: "ADMIN_IT" });
const kepsek = () => bangunAktor(store, { sub: "sub-ks", nama: "Kepala Sekolah", peran: "KEPALA_SEKOLAH" });
const bk = () => bangunAktor(store, { sub: "sub-bk", nama: "BK", peran: "BK" });
const guru = (id: string) => bangunAktor(store, { sub: `sub-${id}`, nama: id, peran: "GURU", nip: id });
const siswa = (nis: string) => bangunAktor(store, { sub: `sub-${nis}`, nama: nis, peran: "SISWA", nis });

async function ditolak(p: Promise<unknown>, status: number) {
  await assert.rejects(p, (e: unknown) => e instanceof GalatLayanan && e.status === status);
}

describe("Ruang Kelas, Penugasan, Sinkronisasi Siswa, dan Klasemen per Jurusan", () => {
  it("membedakan periode belum aktif vs belum ada kelas di Kesiapan Rapor", async () => {
    const kosong = new MemoryStore({});
    const ks = await bangunAktor(kosong, { sub: "ks", nama: "KS", peran: "KEPALA_SEKOLAH" });
    const r1 = await daftarRaporKelas(kosong, ks);
    assert.equal(r1.periode, null);
    assert.equal(r1.alasanKosong, "PERIODE_BELUM_AKTIF");

    await kosong.simpanPeriode({ id: "p1", tahunAjaran: "2026/2027", semester: "GANJIL", aktif: true, mulai: "2026-07-13", selesai: "2026-12-20" });
    const r2 = await daftarRaporKelas(kosong, ks);
    assert.equal(r2.alasanKosong, "DATA_KOSONG");
    assert.equal(r2.kelas.length, 0);
  });

  it("sinkronisasi siswa idempoten, menolak baris tidak valid, dan menjaga histori nilai", async () => {
    const nilaiAwal = (await store.daftarNilai("p-2026-ganjil")).length;
    const h1 = await sinkronSiswaDariMaster(store, [
      { nis: "demo.xa01", nisn: "99990001", nama: "Siswa Demo XA01", namaKelas: "X Demo A", status: "AKTIF" },
      { nis: "2026901", nisn: "99990901", nama: "Siswa Baru A", namaKelas: "X TJKT 1", status: "AKTIF" },
      { nis: "2026901", nisn: "99990901", nama: "Duplikat", namaKelas: "X TJKT 1", status: "AKTIF" },
      { nis: "", nama: "Tanpa NIS", namaKelas: "X TJKT 1", status: "AKTIF" },
    ]);
    assert.equal(h1.ditambah, 1);
    assert.equal(h1.diperbarui, 1);
    assert.equal(h1.duplikat, 1);
    assert.equal(h1.ditolak, 1);
    assert.equal(h1.kelasBaru, 1);
    assert.equal((await store.daftarNilai("p-2026-ganjil")).length, nilaiAwal, "histori nilai tidak hilang");

    // Ulangi file sama -> 0 tambahan, 0 perubahan
    const h2 = await sinkronSiswaDariMaster(store, [
      { nis: "demo.xa01", nisn: "99990001", nama: "Siswa Demo XA01", namaKelas: "X Demo A", status: "AKTIF" },
      { nis: "2026901", nisn: "99990901", nama: "Siswa Baru A", namaKelas: "X TJKT 1", status: "AKTIF" },
    ]);
    assert.equal(h2.ditambah, 0);
    assert.equal(h2.diperbarui, 0);
  });

  it("ADMIN_IT dan KEPALA_SEKOLAH mengelola kelas, memindahkan siswa dengan riwayat, dan menjaga wali periode lama", async () => {
    const a = await adminIt();
    const ks = await kepsek();
    await ditolak(simpanRuangKelas(store, await bk(), { nama: "XI Baru", tingkat: "XI", program: "MPLB" }), 403);
    await ditolak(simpanRuangKelas(store, await siswa("demo.xa01"), { nama: "XI Baru", tingkat: "XI", program: "MPLB" }), 403);

    const kBaru = await simpanRuangKelas(store, a, { nama: "XI TJKT 1", tingkat: "XI", program: "TJKT" });
    await ditolak(simpanRuangKelas(store, ks, { nama: "xi tjkt 1", tingkat: "XI", program: "TJKT" }), 409);

    const daftar = await daftarRuangKelas(store, ks, { q: "TJKT" });
    assert.equal(daftar.kelas.length, 1);
    assert.equal(daftar.kelas[0]!.id, kBaru.id);

    // Pindah siswa dengan alasan wajib
    await ditolak(pindahkanSiswa(store, ks, { siswaId: "s-k-xa-01", keKelasId: kBaru.id, alasan: "" }), 400);
    await pindahkanSiswa(store, ks, { siswaId: "s-k-xa-01", keKelasId: kBaru.id, alasan: "Pindah jurusan atas permintaan wali" });
    const det = await detailRuangKelas(store, ks, kBaru.id);
    assert.equal(det.siswa.length, 1);
    assert.equal(det.riwayatPerpindahan.length, 1);
    assert.equal(det.riwayatPerpindahan[0]!.dariKelasNama, "X Demo A");

    // Tambah periode baru & ubah wali kelas hanya pada periode baru
    await store.simpanPeriode({ id: "p-2027-genap", tahunAjaran: "2026/2027", semester: "GENAP", aktif: false, mulai: "2027-01-05", selesai: "2027-06-20" });
    await tetapkanWaliKelas(store, ks, { periodeId: "p-2027-genap", kelasId: "k-xa", guruId: "g2", catatan: "SK Semester Genap" });
    const waliLama = (await store.daftarWali("p-2026-ganjil")).find((w) => w.kelasId === "k-xa");
    const waliBaru = (await store.daftarWali("p-2027-genap")).find((w) => w.kelasId === "k-xa");
    assert.equal(waliLama?.guruId, "g1", "histori wali periode sebelumnya tidak tertimpa");
    assert.equal(waliBaru?.guruId, "g2");
  });

  it("pengelolaan guru SSO & penugasan dibatasi super admin dan langsung berlaku di bangunAktor", async () => {
    const a = await adminIt();
    await ditolak(daftarPenugasan(store, await guru("demo.guru1")), 403);
    await ditolak(daftarPenugasan(store, await bk()), 403);

    const gBaru = await kelolaGuru(store, a, { nama: "Guru SSO Baru", username: "gurusso", nip: "1999001" });
    await ditolak(kelolaGuru(store, a, { nama: "Duplikat SSO", username: "gurusso", nip: "1999002" }), 409);

    await tetapkanWaliKelas(store, a, { kelasId: "k-xa", guruId: gBaru.id, catatan: "SK 01" });
    await kelolaPengampu(store, a, { aksi: "tetapkan", kelasId: "k-xa", mapelId: "m-pai", guruId: gBaru.id });

    const aktorBaru = await bangunAktor(store, { sub: "s-baru", nama: "Guru SSO Baru", peran: "GURU", username: "gurusso" });
    assert.equal(aktorBaru.guruId, gBaru.id);
    assert.ok(aktorBaru.kelasWali.includes("k-xa"));
    assert.ok(aktorBaru.mengajar.some((m) => m.kelasId === "k-xa" && m.mapelId === "m-pai"));

    const pData = await daftarPenugasan(store, a);
    assert.ok(pData.riwayat.length >= 2);
  });

  it("nilaiSaya menampilkan wali kelas dan peringkat jurusan tanpa membocorkan nilai siswa lain", async () => {
    const s = await siswa("demo.xa01");
    const saya = await nilaiSaya(store, s);
    assert.equal(saya.siswa.kelas, "X Demo A");
    assert.equal(saya.siswa.waliKelas, "Guru Demo Satu");
    assert.ok(saya.peringkatJurusan);
    assert.equal(saya.peringkatJurusan!.program, "Program Demo 1");

    const k = (await klasemen(store, s, { cakupan: "program" }))!;
    assert.equal(k.podium.length, 0);
    assert.equal(k.daftar, null);
  });

  it("sinkronSiswaMassal idempoten lewat eventId, mencatat perpindahan kelas, dan menjaga histori nilai saat NONAKTIF", async () => {
    const nilaiSebelum = (await store.daftarNilai(PERIODE_DEMO)).filter((n) => n.siswaId === "s-k-xa-01");
    assert.ok(nilaiSebelum.length > 0);

    const h1 = await store.sinkronSiswaMassal([
      { eventId: "sync-ev-1", nis: "demo.xa01", nama: "Siswa Demo X-A 01", namaKelas: "X Demo B", status: "NONAKTIF" },
    ]);
    assert.equal(h1.diperbarui, 1);
    assert.equal(h1.duplikat, 0);

    // Event duplikat diabaikan idempoten
    const hDup = await store.sinkronSiswaMassal([
      { eventId: "sync-ev-1", nis: "demo.xa01", nama: "Siswa Demo X-A 01", namaKelas: "X Demo B", status: "NONAKTIF" },
    ]);
    assert.equal(hDup.duplikat, 1);

    // Histori perpindahan kelas tercatat & histori nilai tetap utuh
    const riwayatPindah = (await store.daftarRiwayatPerpindahan()).filter((r) => r.siswaId === "s-k-xa-01");
    assert.equal(riwayatPindah.length, 1);
    assert.equal(riwayatPindah[0]!.keKelasId, "k-xb");

    const nilaiSesudah = (await store.daftarNilai(PERIODE_DEMO)).filter((n) => n.siswaId === "s-k-xa-01");
    assert.equal(nilaiSesudah.length, nilaiSebelum.length);
  });

  it("sinkronSiswaMassal menolak event berurutan yang lebih lama dan mendukung pembaruan NIS via previousNis", async () => {
    const hNewer = await store.sinkronSiswaMassal([
      { eventId: "seq-10", sequence: 10, nis: "demo.xa01", nama: "Nama Terbaru", namaKelas: "X Demo B", status: "AKTIF" },
    ]);
    assert.equal(hNewer.diperbarui, 1);

    // Event lama (sequence 5 < 10) tidak boleh menimpa data terbaru
    const hStale = await store.sinkronSiswaMassal([
      { eventId: "seq-5", sequence: 5, nis: "demo.xa01", nama: "Nama Lama Stale", namaKelas: "X Demo A", status: "NONAKTIF" },
    ]);
    assert.equal(hStale.duplikat, 1);
    assert.equal(hStale.diperbarui, 0);

    // Pembaruan NIS lewat previousNis mempertahankan ID siswa dan histori nilai
    const nilaiSebelum = (await store.daftarNilai(PERIODE_DEMO)).filter((n) => n.siswaId === "s-k-xa-01");
    const hRename = await store.sinkronSiswaMassal([
      { eventId: "seq-11", sequence: 11, previousNis: "demo.xa01", nis: "demo.xa01.baru", nama: "Nama Terbaru", namaKelas: "X Demo B", status: "AKTIF" },
    ]);
    assert.equal(hRename.diperbarui, 1);
    assert.equal(hRename.ditambah, 0);
    const nilaiSesudah = (await store.daftarNilai(PERIODE_DEMO)).filter((n) => n.siswaId === "s-k-xa-01");
    assert.equal(nilaiSesudah.length, nilaiSebelum.length);
  });
});
