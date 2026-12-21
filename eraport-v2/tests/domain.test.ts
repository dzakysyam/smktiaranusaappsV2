import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { peranBolehMasuk, petakanPeranOidc, punyaIzin, type Aktor } from "../src/domain/akses";
import { agendaDalamBulan, formatTanggal, geserBulan, kisiBulan, tanggalJakarta, type Agenda } from "../src/domain/kalender";
import { hitungKlasemen, type SiswaKlasemen } from "../src/domain/klasemen";
import { kunciNilai, statusKetuntasan, type Ambang, type Nilai } from "../src/domain/nilai";
import { periksaAksiRapor } from "../src/domain/rapor";
import { periksaPerubahan, type TindakLanjut } from "../src/domain/tindak-lanjut";
import { bolehUbahCatatan, statusPeserta, type CatatanUjian } from "../src/domain/ujian";

const amb = (nilai: number): Ambang => ({ periodeId: "p", mapelId: "m", istilah: "KKTP", nilai, sumber: "uji" });
const n = (siswaId: string, mapelId: string, nilaiAkhir: number | null, status: "DRAF" | "FINAL" = "FINAL"): Nilai => ({
  periodeId: "p", siswaId, mapelId, nilaiAkhir, status, diperbaruiOleh: "uji", diperbaruiPada: "2026-12-01T00:00:00.000Z",
});

describe("ambang ketuntasan per mapel", () => {
  it("membandingkan hanya nilai final dengan ambang yang ada", () => {
    assert.equal(statusKetuntasan(n("s", "m", 74.99), amb(75)), "DI_BAWAH");
    assert.equal(statusKetuntasan(n("s", "m", 75), amb(75)), "TUNTAS");
    assert.equal(statusKetuntasan(n("s", "m", 60, "DRAF"), amb(75)), "NILAI_BELUM_FINAL");
    assert.equal(statusKetuntasan(n("s", "m", null), amb(75)), "BELUM_ADA_NILAI");
    assert.equal(statusKetuntasan(undefined, amb(75)), "BELUM_ADA_NILAI");
  });
  it("tanpa ambang resmi tidak memakai angka global", () => {
    assert.equal(statusKetuntasan(n("s", "m", 10), undefined), "AMBANG_BELUM_DITETAPKAN");
  });
});

describe("rumus klasemen RATA_WAJIB_V1", () => {
  const siswa = (id: string, aktif = true): SiswaKlasemen => ({ id, nama: `Siswa ${id}`, kelasId: "k", kelasNama: "K", program: "P", aktif });
  const wajib = new Map([["k", ["m1", "m2"]]]);
  const peta = (list: Nilai[]) => new Map(list.map((x) => [kunciNilai(x.siswaId, x.mapelId), x]));

  it("nilai lengkap dirata-rata dan diurutkan", () => {
    const h = hitungKlasemen({ siswa: [siswa("a"), siswa("b")], mapelWajibPerKelas: wajib, nilai: peta([n("a", "m1", 80), n("a", "m2", 90), n("b", "m1", 70), n("b", "m2", 70)]) });
    assert.deepEqual(h.peringkat.map((p) => [p.siswaId, p.rataRata, p.peringkat]), [["a", 85, 1], ["b", 70, 2]]);
  });
  it("nilai kosong atau draf tidak dihitung 0, siswa masuk daftar belum lengkap", () => {
    const h = hitungKlasemen({ siswa: [siswa("a"), siswa("b")], mapelWajibPerKelas: wajib, nilai: peta([n("a", "m1", 80), n("b", "m1", 99), n("b", "m2", 99, "DRAF")]) });
    assert.equal(h.peringkat.length, 0);
    assert.deepEqual(h.belumLengkap.map((b) => [b.siswaId, b.kurang]), [["a", 1], ["b", 1]]);
  });
  it("nilai sama mendapat peringkat sama (1, 1, 3)", () => {
    const h = hitungKlasemen({
      siswa: [siswa("a"), siswa("b"), siswa("c")],
      mapelWajibPerKelas: wajib,
      nilai: peta([n("a", "m1", 90), n("a", "m2", 80), n("b", "m1", 80), n("b", "m2", 90), n("c", "m1", 70), n("c", "m2", 70)]),
    });
    assert.deepEqual(h.peringkat.map((p) => p.peringkat), [1, 1, 3]);
  });
  it("pembulatan dua desimal half-up", () => {
    const h = hitungKlasemen({ siswa: [siswa("a")], mapelWajibPerKelas: new Map([["k", ["m1", "m2", "m3"]]]), nilai: peta([n("a", "m1", 80), n("a", "m2", 80), n("a", "m3", 80.01)]) });
    assert.equal(h.peringkat[0]!.rataRata, 80); // 80.0033 -> 80.00
    const h2 = hitungKlasemen({ siswa: [siswa("a")], mapelWajibPerKelas: wajib, nilai: peta([n("a", "m1", 80), n("a", "m2", 80.01)]) });
    assert.equal(h2.peringkat[0]!.rataRata, 80.01); // 80.005 -> 80.01
  });
  it("siswa nonaktif tidak diikutkan, mapel pilihan tidak ikut dihitung", () => {
    const h = hitungKlasemen({ siswa: [siswa("a"), siswa("x", false)], mapelWajibPerKelas: wajib, nilai: peta([n("a", "m1", 80), n("a", "m2", 80), n("a", "pilihan", 10)]) });
    assert.equal(h.tidakAktif, 1);
    assert.equal(h.peringkat[0]!.rataRata, 80);
  });
  it("perubahan nilai final mengubah hasil dan versi", () => {
    const awal = [n("a", "m1", 80), n("a", "m2", 80), n("b", "m1", 85), n("b", "m2", 85)];
    const h1 = hitungKlasemen({ siswa: [siswa("a"), siswa("b")], mapelWajibPerKelas: wajib, nilai: peta(awal) });
    const h2 = hitungKlasemen({ siswa: [siswa("a"), siswa("b")], mapelWajibPerKelas: wajib, nilai: peta([...awal.slice(0, 1), n("a", "m2", 100), ...awal.slice(2)]) });
    assert.equal(h1.peringkat[0]!.siswaId, "b");
    assert.equal(h2.peringkat[0]!.siswaId, "a");
    assert.notEqual(h1.versi, h2.versi);
  });
  it("kelas tanpa mapel wajib tidak menghasilkan peringkat palsu", () => {
    const h = hitungKlasemen({ siswa: [siswa("a")], mapelWajibPerKelas: new Map(), nilai: new Map() });
    assert.equal(h.belumLengkap[0]!.alasan, "MAPEL_WAJIB_BELUM_DITETAPKAN");
  });
});

describe("catatan ujian", () => {
  const cat = (status: CatatanUjian["status"]): CatatanUjian => ({ id: "c", ujianId: "u", siswaId: "s", status, alasan: null, dicatatOleh: "x", dicatatPada: "", diperbaruiPada: "" });
  it("nilai kosong tidak pernah menjadi tidak ikut ujian", () => {
    assert.equal(statusPeserta(undefined, undefined), "BELUM_ADA_NILAI");
    assert.equal(statusPeserta(undefined, n("s", "m", null)), "BELUM_ADA_NILAI");
    assert.equal(statusPeserta(undefined, n("s", "m", 50, "DRAF")), "NILAI_BELUM_DIINPUT_FINAL");
    assert.equal(statusPeserta(undefined, n("s", "m", 50)), "ADA_NILAI");
  });
  it("status tidak ikut hanya dari catatan petugas", () => {
    assert.equal(statusPeserta(cat("TIDAK_IKUT"), undefined), "TIDAK_IKUT");
    assert.equal(statusPeserta(cat("SUSULAN_DIJADWALKAN"), n("s", "m", null)), "SUSULAN_DIJADWALKAN");
  });
  it("transisi catatan terbatas", () => {
    assert.ok(bolehUbahCatatan("BELUM_DIVERIFIKASI", "TIDAK_IKUT"));
    assert.ok(!bolehUbahCatatan("SUSULAN_SELESAI", "TIDAK_IKUT"));
  });
});

describe("tindak lanjut", () => {
  const tl: TindakLanjut = {
    id: "t", periodeId: "p", siswaId: "s", mapelId: "m", ujianId: null, sumber: "BAWAH_AMBANG", kategori: "REMEDIAL", penanggungJawabGuruId: "g",
    catatan: "c", rencanaTanggal: null, selesaiTanggal: null, status: "PERLU_DITINJAU", hasil: null, dibuatOleh: "x", dibuatPada: "", diperbaruiPada: "",
  };
  it("dijadwalkan wajib tanggal, selesai wajib hasil + tanggal", () => {
    assert.match(periksaPerubahan(tl, { status: "DIJADWALKAN" })!, /tanggal rencana/);
    assert.equal(periksaPerubahan(tl, { status: "DIJADWALKAN", rencanaTanggal: "2026-12-20" }), null);
    assert.match(periksaPerubahan(tl, { status: "SELESAI", selesaiTanggal: "2026-12-20" })!, /hasil/);
    assert.equal(periksaPerubahan(tl, { status: "SELESAI", hasil: "Remedial tuntas", selesaiTanggal: "2026-12-20" }), null);
    assert.match(periksaPerubahan(tl, { status: "DIJADWALKAN", rencanaTanggal: "2026-02-31" })!, /tanggal rencana/);
  });
  it("status tertutup tidak bisa dibuka lagi", () => {
    assert.ok(periksaPerubahan({ ...tl, status: "SELESAI" }, { status: "BERJALAN" }));
    assert.match(periksaPerubahan(tl, { status: "DIBATALKAN" })!, /alasan/);
  });
});

describe("alur rapor", () => {
  it("wali mengajukan bila nilai lengkap, kepsek meninjau, wali menerbitkan", () => {
    assert.match(periksaAksiRapor("DRAF", "AJUKAN", "WALI", { nilaiLengkap: false, catatan: "" })!, /final/);
    assert.equal(periksaAksiRapor("DRAF", "AJUKAN", "WALI", { nilaiLengkap: true, catatan: "" }), null);
    assert.ok(periksaAksiRapor("DIAJUKAN", "SETUJUI", "WALI", { nilaiLengkap: true, catatan: "" }));
    assert.match(periksaAksiRapor("DIAJUKAN", "MINTA_REVISI", "KEPALA_SEKOLAH", { nilaiLengkap: true, catatan: " " })!, /catatan/);
    assert.equal(periksaAksiRapor("DISETUJUI", "TERBITKAN", "WALI", { nilaiLengkap: true, catatan: "" }), null);
    assert.ok(periksaAksiRapor("DIAJUKAN", "TERBITKAN", "WALI", { nilaiLengkap: true, catatan: "" }));
  });
});

describe("kalender akademik", () => {
  it("minggu mulai Senin; jumlah baris mengikuti bulan", () => {
    const feb27 = kisiBulan(2027, 2); // 1 Feb 2027 hari Senin, 28 hari
    assert.equal(feb27.length, 4);
    assert.equal(feb27[0]![0]!.tanggal, "2027-02-01");
    const agu26 = kisiBulan(2026, 8); // 1 Agu 2026 hari Sabtu
    assert.equal(agu26.length, 6);
    assert.equal(agu26[0]![5]!.tanggal, "2026-08-01");
    assert.equal(agu26[0]![0]!.diBulanIni, false);
    assert.equal(kisiBulan(2026, 12).length, 5);
  });
  it("pergantian bulan dan tahun", () => {
    assert.deepEqual(geserBulan(2026, 12, 1), { tahun: 2027, bulan: 1 });
    assert.deepEqual(geserBulan(2027, 1, -1), { tahun: 2026, bulan: 12 });
    assert.deepEqual(geserBulan(2026, 3, -15), { tahun: 2024, bulan: 12 });
  });
  it("zona Asia/Jakarta dan locale id-ID", () => {
    assert.equal(tanggalJakarta(new Date("2026-12-31T17:30:00Z")), "2027-01-01");
    assert.equal(tanggalJakarta(new Date("2026-12-31T16:59:00Z")), "2026-12-31");
    assert.equal(formatTanggal("2026-12-19"), "19 Desember 2026");
  });
  it("agenda lintas bulan muncul di kedua bulan", () => {
    const a: Agenda = { id: "a", periodeId: "p", judul: "Ujian", kategori: "UJIAN", mulai: "2026-11-30", selesai: "2026-12-02", keterangan: null, dibatalkan: false, sumber: "uji" };
    assert.equal(agendaDalamBulan([a], 2026, 11).length, 1);
    assert.equal(agendaDalamBulan([a], 2026, 12).length, 1);
    assert.equal(agendaDalamBulan([a], 2027, 1).length, 0);
  });
});

describe("peran dan izin", () => {
  const aktor = (p: Partial<Aktor>): Aktor => ({ sub: "x", nama: "x", peran: "GURU", guruId: null, mengajar: [], kelasWali: [], siswaId: null, ...p });
  it("pemetaan klaim roles Humanis", () => {
    assert.equal(petakanPeranOidc(["GURU", "BK"]), "GURU");
    assert.equal(petakanPeranOidc(["principal"]), "KEPALA_SEKOLAH");
    assert.equal(petakanPeranOidc(["TATA_USAHA", "tu_staff"]), null);
    assert.equal(petakanPeranOidc("GURU"), null);
  });
  it("GURU, BK, dan KEPALA_SEKOLAH boleh masuk sebelum CR-003 penuh; ADMIN dan SISWA ditolak", () => {
    assert.ok(peranBolehMasuk("GURU", false));
    assert.ok(peranBolehMasuk("BK", false));
    assert.ok(peranBolehMasuk("KEPALA_SEKOLAH", false));
    assert.ok(!peranBolehMasuk("ADMIN", false));
    assert.ok(!peranBolehMasuk("SISWA", false));
    assert.ok(peranBolehMasuk("ADMIN", true));
    assert.ok(peranBolehMasuk("SISWA", true));
  });
  it("izin per peran", () => {
    assert.ok(!punyaIzin(aktor({ peran: "BK" }), "tindak_lanjut:buat"));
    assert.ok(punyaIzin(aktor({ peran: "BK" }), "bawah_ambang:lihat"));
    assert.ok(!punyaIzin(aktor({ peran: "GURU" }), "klasemen:lihat"));
    assert.ok(punyaIzin(aktor({ peran: "GURU", kelasWali: ["k"] }), "klasemen:lihat"));
    assert.ok(!punyaIzin(aktor({ peran: "SISWA" }), "klasemen:lihat"));
    assert.ok(punyaIzin(aktor({ peran: "SISWA", siswaId: "s" }), "klasemen:lihat"));
    assert.ok(!punyaIzin(aktor({ peran: "SISWA", siswaId: "s" }), "bawah_ambang:lihat"));
    assert.ok(punyaIzin(aktor({ peran: "KEPALA_SEKOLAH" }), "rapor:tinjau"));
  });
});
