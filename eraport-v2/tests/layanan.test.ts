import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import type { Aktor } from "../src/domain/akses";
import {
  aksiRapor,
  aturAmbang,
  bangunAktor,
  buatTindakLanjut,
  catatUjian,
  daftarBawahAmbang,
  daftarCatatanUjian,
  detailTindakLanjut,
  GalatLayanan,
  kalender,
  klasemen,
  nilaiSaya,
  ringkasanDasbor,
  simpanNilai,
  ubahTindakLanjut,
} from "../src/lib/layanan";
import { dataDemo } from "./fixtures/data-uji";
import { MemoryStore } from "../src/lib/store/memory";

let store: MemoryStore;
beforeEach(() => {
  store = new MemoryStore(dataDemo());
});

const guru = (nip: string) => bangunAktor(store, { sub: `sub-${nip}`, nama: nip, peran: "GURU", nip });
const siswa = (nis: string) => bangunAktor(store, { sub: `sub-${nis}`, nama: nis, peran: "SISWA", nis });
const staf = (peran: "ADMIN_IT" | "KEPALA_SEKOLAH" | "BK"): Promise<Aktor> => bangunAktor(store, { sub: `sub-${peran}`, nama: peran, peran });

async function ditolak(p: Promise<unknown>, status: number) {
  await assert.rejects(p, (e: unknown) => e instanceof GalatLayanan && e.status === status);
}

describe("penautan akun SSO", () => {
  it("guru ditautkan lewat NIP/username, siswa lewat NIS", async () => {
    const g = await guru("demo.guru3");
    assert.equal(g.guruId, "g3");
    assert.equal(g.mengajar.length, 3);
    assert.deepEqual(g.kelasWali, ["k-xb"]);
    const s = await siswa("demo.xa01");
    assert.equal(s.siswaId, "s-k-xa-01");
    const pindah = await siswa("demo.xb12");
    assert.equal(pindah.siswaId, null, "siswa pindah tidak ditautkan");
    const asing = await bangunAktor(store, { sub: "x", nama: "Siswa Demo XA01", peran: "SISWA" });
    assert.equal(asing.siswaId, null, "tidak pernah mencocokkan lewat nama");
  });
});

describe("bawah ambang dan cakupan", () => {
  it("guru hanya melihat mapel yang diampu + kelas binaan", async () => {
    const g = await guru("demo.guru2"); // mengampu Bahasa & Pilihan, bukan wali
    const r = await daftarBawahAmbang(store, g);
    assert.ok(r.baris.length > 0);
    assert.ok(r.baris.every((b) => b.mapelId === "m-ind"), "Pilihan tanpa ambang tidak muncul");
    const w = await guru("demo.guru3"); // wali X Demo B
    const rw = await daftarBawahAmbang(store, w);
    assert.ok(rw.baris.every((b) => b.mapelId === "m-mtk" || b.kelasId === "k-xb"));
  });
  it("satu sumber hitungan untuk dasbor dan tabel", async () => {
    const a = await staf("BK");
    const tabel = await daftarBawahAmbang(store, a);
    const dasbor = await ringkasanDasbor(store, a);
    assert.equal("bawahAmbang" in dasbor && dasbor.bawahAmbang.jumlahEntri, tabel.baris.length);
  });
  it("siswa tidak bisa melihat daftar bawah ambang", async () => {
    await ditolak(daftarBawahAmbang(store, await siswa("demo.xa01")), 403);
  });
});

describe("catatan ujian", () => {
  it("nilai kosong tidak tercatat sebagai tidak ikut ujian", async () => {
    const r = await daftarCatatanUjian(store, await staf("BK"));
    assert.equal(r.baris.length, 3);
    assert.ok(!r.baris.some((b) => b.siswaId === "s-k-xa-03"), "siswa tanpa nilai matematika tidak otomatis masuk");
  });
  it("hanya guru pengampu yang boleh mencatat", async () => {
    await ditolak(catatUjian(store, await guru("demo.guru1"), { ujianId: "u-m-mtk", siswaId: "s-k-xa-03", status: "TIDAK_IKUT" }), 403);
    await catatUjian(store, await guru("demo.guru3"), { ujianId: "u-m-mtk", siswaId: "s-k-xa-03", status: "TIDAK_IKUT", alasan: "  Izin   keluarga " });
    const r = await daftarCatatanUjian(store, await staf("BK"));
    assert.equal(r.baris.find((b) => b.siswaId === "s-k-xa-03")?.alasan, "Izin keluarga");
  });
});

describe("tindak lanjut", () => {
  it("dibuat hanya dari data terverifikasi, riwayat tersimpan", async () => {
    const g = await guru("demo.guru2");
    const baris = (await daftarBawahAmbang(store, g)).baris[0]!;
    const t = await buatTindakLanjut(store, g, { sumber: "BAWAH_AMBANG", siswaId: baris.siswaId, mapelId: baris.mapelId, kategori: "REMEDIAL", catatan: "Remedial tertulis" });
    assert.equal(t.status, "PERLU_DITINJAU");
    assert.equal(t.penanggungJawabGuruId, "g2");
    await ubahTindakLanjut(store, g, t.id, { status: "DIJADWALKAN", rencanaTanggal: "2026-12-21" });
    await ubahTindakLanjut(store, g, t.id, { status: "SELESAI", hasil: "Nilai remedial dicatat guru", selesaiTanggal: "2026-12-22" });
    const d = await detailTindakLanjut(store, g, t.id);
    assert.deepEqual(d.riwayat.map((r) => r.statusBaru), ["PERLU_DITINJAU", "DIJADWALKAN", "SELESAI"]);
    assert.equal(d.riwayat[1]!.statusLama, "PERLU_DITINJAU");
    await ditolak(ubahTindakLanjut(store, g, t.id, { status: "BERJALAN" }), 400);
  });
  it("menolak sumber yang tidak terverifikasi dan BK tidak membuat", async () => {
    const g = await guru("demo.guru2");
    const tuntas = (await store.daftarNilai("p-2026-ganjil")).find((n) => n.mapelId === "m-ind" && (n.nilaiAkhir ?? 0) >= 80)!;
    await ditolak(buatTindakLanjut(store, g, { sumber: "BAWAH_AMBANG", siswaId: tuntas.siswaId, mapelId: "m-ind", kategori: "REMEDIAL", catatan: "x" }), 409);
    await ditolak(buatTindakLanjut(store, g, { sumber: "CATATAN_UJIAN", siswaId: "s-k-xa-01", mapelId: "m-ind", ujianId: "u-m-ind", kategori: "UJIAN_SUSULAN", catatan: "x" }), 409);
    await ditolak(buatTindakLanjut(store, await staf("BK"), { sumber: "BAWAH_AMBANG", siswaId: "s-k-xa-01", mapelId: "m-ind", kategori: "REMEDIAL", catatan: "x" }), 403);
  });
  it("penanggung jawab harus guru pengampu atau wali kelas", async () => {
    const g = await guru("demo.guru2");
    const b = (await daftarBawahAmbang(store, g)).baris[0]!;
    await ditolak(buatTindakLanjut(store, g, { sumber: "BAWAH_AMBANG", siswaId: b.siswaId, mapelId: b.mapelId, kategori: "REMEDIAL", catatan: "x", penanggungJawabGuruId: "g9" }), 400);
  });
});

describe("klasemen", () => {
  it("staf melihat daftar lengkap terpisah per jurusan dengan label belum resmi", async () => {
    const p1 = (await klasemen(store, await staf("KEPALA_SEKOLAH"), { cakupan: "program", nilai: "Program Demo 1", tingkat: "X" }))!;
    assert.equal(p1.rumus.resmi, false);
    assert.equal(p1.cakupan, "program");
    assert.ok(p1.daftar && p1.daftar.length > 0);
    assert.ok(p1.daftar.every((d) => d.program === "Program Demo 1"), "tidak boleh menggabungkan lintas jurusan");
    assert.ok(p1.belumLengkap > 0, "siswa tanpa nilai lengkap tidak diperingkat");

    const p2 = (await klasemen(store, await staf("KEPALA_SEKOLAH"), { cakupan: "program", nilai: "Program Demo 2", tingkat: "X" }))!;
    assert.equal(p2.cakupan, "program");
    assert.ok(p2.tidakAktif >= 1, "siswa pindah di Program Demo 2 dihitung terpisah");
  });
  it("nilai sama mendapat peringkat sama", async () => {
    const r = (await klasemen(store, await staf("ADMIN_IT"), { cakupan: "kelas", nilai: "k-xa" }))!;
    const a = r.daftar!.find((x) => x.siswaId === "s-k-xa-04")!;
    const b = r.daftar!.find((x) => x.siswaId === "s-k-xa-05")!;
    assert.equal(a.peringkat, b.peringkat);
  });
  it("siswa hanya melihat posisi sendiri di jurusannya tanpa nilai siswa lain", async () => {
    const s = await siswa("demo.xa01");
    const r = (await klasemen(store, s, { cakupan: "program" }))!;
    assert.equal(r.cakupan, "program");
    assert.equal(r.daftar, null);
    assert.equal(r.podium.length, 0, "nilai pribadi siswa lain tidak boleh ditampilkan");
    assert.ok(r.saya === null || r.saya.siswaId === "s-k-xa-01");
    assert.equal(r.waliKelas, "Guru Demo Satu");
  });
  it("wali hanya kelas binaan, guru biasa ditolak", async () => {
    const w = (await klasemen(store, await guru("demo.guru3"), { cakupan: "kelas", nilai: "k-xa" }))!;
    assert.equal(w.nilaiCakupan, "k-xb");
    await ditolak(klasemen(store, await guru("demo.guru2"), {}), 403);
  });
  it("hasil berubah setelah nilai final disimpan (real-time)", async () => {
    const admin = await staf("ADMIN_IT");
    const awal = (await klasemen(store, admin, { cakupan: "kelas", nilai: "k-xa" }))!;
    const terakhir = awal.daftar![awal.daftar!.length - 1]!;
    const versiData = await store.versiData();
    const g = await guru("demo.guru1");
    await simpanNilai(store, g, { mapelId: "m-pai", kelasId: "k-xa", status: "FINAL", entri: [{ siswaId: terakhir.siswaId, nilaiAkhir: 100 }] });
    assert.ok((await store.versiData()) > versiData);
    const baru = (await klasemen(store, admin, { cakupan: "kelas", nilai: "k-xa" }))!;
    assert.notEqual(baru.versi, awal.versi);
    const posisiBaru = baru.daftar!.find((x) => x.siswaId === terakhir.siswaId)!;
    assert.ok(posisiBaru.rataRata > terakhir.rataRata);
  });
});

describe("nilai, rapor, dan publikasi ke siswa", () => {
  it("alur lengkap: lengkapi nilai -> ajukan -> revisi -> setujui -> terbit -> siswa melihat", async () => {
    const wali = await guru("demo.guru1"); // wali X Demo A, mengampu Agama
    await ditolak(aksiRapor(store, wali, { kelasId: "k-xa", aksi: "AJUKAN" }), 409); // nilai matematika -03 belum ada
    const mtk = await guru("demo.guru3");
    await ditolak(simpanNilai(store, mtk, { mapelId: "m-mtk", kelasId: "k-xa", status: "FINAL", entri: [{ siswaId: "s-k-xa-03", nilaiAkhir: null }] }), 400);
    await ditolak(simpanNilai(store, mtk, { mapelId: "m-mtk", kelasId: "k-xa", status: "FINAL", entri: [{ siswaId: "s-k-xa-03", nilaiAkhir: 101 }] }), 400);
    await simpanNilai(store, mtk, { mapelId: "m-mtk", kelasId: "k-xa", status: "FINAL", entri: [{ siswaId: "s-k-xa-03", nilaiAkhir: 77.456 }] });
    assert.equal((await store.daftarNilai("p-2026-ganjil")).find((n) => n.siswaId === "s-k-xa-03" && n.mapelId === "m-mtk")!.nilaiAkhir, 77.46);

    await aksiRapor(store, wali, { kelasId: "k-xa", aksi: "AJUKAN" });
    await ditolak(simpanNilai(store, mtk, { mapelId: "m-mtk", kelasId: "k-xa", status: "FINAL", entri: [{ siswaId: "s-k-xa-03", nilaiAkhir: 80 }] }), 409);
    const ks = await staf("KEPALA_SEKOLAH");
    await ditolak(aksiRapor(store, ks, { kelasId: "k-xa", aksi: "MINTA_REVISI", catatan: "" }), 409);
    await aksiRapor(store, ks, { kelasId: "k-xa", aksi: "MINTA_REVISI", catatan: "Periksa nilai kejuruan" });
    await aksiRapor(store, wali, { kelasId: "k-xa", aksi: "AJUKAN" });
    await ditolak(aksiRapor(store, wali, { kelasId: "k-xa", aksi: "SETUJUI" }), 403);
    await aksiRapor(store, ks, { kelasId: "k-xa", aksi: "SETUJUI" });

    const s = await siswa("demo.xa01");
    let saya = await nilaiSaya(store, s);
    assert.equal(saya.periode.find((p) => p.periode.id === "p-2026-ganjil")!.terbit, false);
    assert.equal(saya.periode.find((p) => p.periode.id === "p-2026-ganjil")!.nilai.length, 0, "nilai belum terbit tidak dibuka");

    await ditolak(aksiRapor(store, await guru("demo.guru3"), { kelasId: "k-xa", aksi: "TERBITKAN" }), 403);
    await aksiRapor(store, wali, { kelasId: "k-xa", aksi: "TERBITKAN" });
    saya = await nilaiSaya(store, s);
    const aktif = saya.periode.find((p) => p.periode.id === "p-2026-ganjil")!;
    assert.equal(aktif.terbit, true);
    assert.equal(aktif.nilai.length, 5);
    assert.equal((await store.daftarFeedbackRapor("p-2026-ganjil")).length, 5);
  });
});

describe("ambang dan kalender", () => {
  it("hanya admin menetapkan ambang dengan dasar penetapan", async () => {
    const admin = await staf("ADMIN_IT");
    await ditolak(aturAmbang(store, admin, { mapelId: "m-pil", nilai: 70, istilah: "KKTP", sumber: "" }), 400);
    await ditolak(aturAmbang(store, admin, { mapelId: "m-pil", nilai: 70, istilah: "Nilai", sumber: "SK" }), 400);
    await ditolak(aturAmbang(store, await guru("demo.guru2"), { mapelId: "m-pil", nilai: 70, istilah: "KKTP", sumber: "SK" }), 403);
    await aturAmbang(store, admin, { mapelId: "m-pil", nilai: 70, istilah: "KKTP", sumber: "SK uji" });
    assert.ok((await store.daftarAmbang("p-2026-ganjil")).some((a) => a.mapelId === "m-pil"));
  });
  it("kalender memfilter kategori dan memberi agenda mendatang", async () => {
    const r = await kalender(store, await guru("demo.guru1"), { tahun: 2026, bulan: 12, kategori: "UJIAN" }, new Date("2026-11-20T03:00:00Z"));
    assert.ok(r.agenda.every((a) => a.kategori === "UJIAN"));
    assert.equal(r.hariIni, "2026-11-20");
    assert.ok(r.mendatang.length > 0);
  });
});
