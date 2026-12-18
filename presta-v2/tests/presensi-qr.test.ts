import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bentukAktor, TUGAS_KOSONG } from "../src/domain/akses";
import { putuskanPindai, JADWAL_BAWAAN } from "../src/domain/presensi";
import { bacaIsiQr, buatToken, dekripsiToken, enkripsiToken, hashToken, isiQr } from "../src/domain/token-qr";
import { waktuSekolah } from "../src/domain/waktu";
import {
  aktivitasPindaiHariIni,
  buatPengajuan,
  cabutKartu,
  catatManual,
  detailKelas,
  finalisasiKelas,
  GalatLayanan,
  hapusSiswaMassal,
  kartuUntukCetak,
  koreksiStatus,
  laporan,
  laporanKeCsv,
  pindai,
  putuskanPengajuan,
  riwayatSiswa,
  ringkasan,
  simpanSiswa,
  terbitkanKartu,
} from "../src/lib/layanan";
import { siapkan, wib } from "./helpers";

async function ditolak(p: Promise<unknown>, status: number, kode?: string) {
  await assert.rejects(p, (e: unknown) => {
    assert.ok(e instanceof GalatLayanan, `bukan GalatLayanan: ${String(e)}`);
    assert.equal(e.status, status);
    if (kode) assert.equal(e.kode, kode);
    return true;
  });
}

describe("token QR", () => {
  it("isi QR hanya token acak tanpa data pribadi, dan bisa dibaca kembali", () => {
    const t = buatToken();
    assert.match(t, /^[A-Za-z0-9_-]{22}$/);
    const isi = isiQr(t);
    assert.equal(bacaIsiQr(`  ${isi}\n`), t);
    assert.equal(bacaIsiQr("NIS 12345"), null);
    assert.equal(bacaIsiQr(`TNP1-${t}x`), null);
  });
  it("hash memakai rahasia server dan token terenkripsi bisa dipulihkan", () => {
    const t = buatToken();
    assert.notEqual(hashToken(t, { QR_TOKEN_SECRET: "a".repeat(32) }), hashToken(t, { QR_TOKEN_SECRET: "b".repeat(32) }));
    const c = enkripsiToken(t);
    assert.ok(!c.includes(t));
    assert.equal(dekripsiToken(c), t);
    const [iv, tag, data] = c.split(".");
    const ubah = data!.slice(0, 2) + (data![2] === "A" ? "B" : "A") + data!.slice(3);
    assert.equal(dekripsiToken(`${iv}.${tag}.${ubah}`), null, "isi yang diubah ditolak oleh tag GCM");
  });
  it("produksi tanpa QR_TOKEN_SECRET ditolak", () => {
    assert.throws(() => hashToken("x", { NODE_ENV: "production" }), /QR_TOKEN_SECRET/);
  });
});

describe("waktu sekolah WIB", () => {
  it("memakai Asia/Jakarta, bukan zona server", () => {
    const w = waktuSekolah(new Date("2026-12-08T23:30:00Z"));
    assert.equal(w.tanggal, "2026-12-09");
    assert.equal(w.jam, "06:30:00");
    assert.equal(w.hari, 3);
  });
});

describe("aturan pindai (murni)", () => {
  const jadwal = JADWAL_BAWAAN[1]!;
  const dasar = { jadwal, libur: null, siswaAktif: true, kartuDicabut: false, catatan: null } as const;
  it("menolak sebelum jam masuk dan sesudah sesi pulang ditutup", () => {
    const r = putuskanPindai({ ...dasar, sesi: "MASUK", waktu: waktuSekolah(wib("05:59")) });
    assert.equal(r.kind === "DITOLAK" && r.kode, "BELUM_WAKTU_MASUK");
    const p = putuskanPindai({ ...dasar, sesi: "PULANG", waktu: waktuSekolah(wib("17:01")) });
    assert.equal(p.kind === "DITOLAK" && p.kode, "SESI_PULANG_DITUTUP");
  });
  it("tepat di batas masuk belum terlambat, semenit lewat terlambat", () => {
    const a = putuskanPindai({ ...dasar, sesi: "MASUK", waktu: waktuSekolah(wib("07:00")) });
    assert.deepEqual(a.kind === "CATAT_MASUK" && [a.terlambat, a.menitTerlambat], [false, 0]);
    const b = putuskanPindai({ ...dasar, sesi: "MASUK", waktu: waktuSekolah(wib("07:01")) });
    assert.deepEqual(b.kind === "CATAT_MASUK" && [b.terlambat, b.menitTerlambat], [true, 1]);
  });
});

describe("kriteria penerimaan 1-3: pindai QR", () => {
  it("1. pindai masuk menghasilkan satu catatan; pindai ulang dan bersamaan tetap satu", async () => {
    const { store, siswa, qr, piket } = await siapkan();
    const isi = qr.get(siswa[0]!.id)!;
    const now = wib("06:45");
    const hasil = await Promise.all(Array.from({ length: 8 }, () => pindai(store, piket, { isi, sesi: "MASUK" }, now)));
    const tercatat = hasil.filter((h) => h.ok && h.jenis === "TERCATAT");
    const sudah = hasil.filter((h) => h.ok && h.jenis === "SUDAH_TERCATAT");
    assert.equal(tercatat.length, 1);
    assert.equal(sudah.length, 7);
    const semua = await store.daftarPresensi({ dari: "2026-12-08", sampai: "2026-12-08", siswaIds: [siswa[0]!.id] });
    assert.equal(semua.length, 1);
    assert.equal(semua[0]!.status, "HADIR");
    assert.equal(semua[0]!.jamPulang, null, "pindai masuk tidak mengisi waktu pulang");
    const ulang = await pindai(store, piket, { isi, sesi: "MASUK" }, wib("06:50"));
    assert.ok(ulang.ok && ulang.jenis === "SUDAH_TERCATAT");
    assert.equal(ulang.ok && ulang.jam, "06:45");
  });

  it("2. pindai lewat batas: Hadir dengan atribut Terlambat; pulang terisi terpisah", async () => {
    const { store, siswa, qr, piket } = await siapkan();
    const isi = qr.get(siswa[1]!.id)!;
    const m = await pindai(store, piket, { isi, sesi: "MASUK" }, wib("07:12"));
    assert.ok(m.ok && m.jenis === "TERCATAT");
    assert.equal(m.ok && m.terlambat, true);
    assert.equal(m.ok && m.menitTerlambat, 12);
    const awal = await pindai(store, piket, { isi, sesi: "PULANG" }, wib("13:00"));
    assert.equal(!awal.ok && awal.kode, "BELUM_WAKTU_PULANG");
    const p = await pindai(store, piket, { isi, sesi: "PULANG" }, wib("14:05"));
    assert.ok(p.ok && p.jenis === "TERCATAT");
    const c = await store.ambilPresensi(siswa[1]!.id, "2026-12-08");
    assert.equal(c?.status, "HADIR");
    assert.equal(c?.terlambat, true);
    assert.ok(c?.jamMasuk && c.jamPulang && c.jamMasuk < c.jamPulang);
  });

  it("3. QR dicabut, QR asing, dan siswa nonaktif tidak menghasilkan presensi", async () => {
    const { store, siswa, qr, piket, admin } = await siapkan();
    const isiLama = qr.get(siswa[2]!.id)!;
    await terbitkanKartu(store, admin, { siswaId: siswa[2]!.id, alasan: "Kartu hilang" }, wib("05:30"));
    const r1 = await pindai(store, piket, { isi: isiLama, sesi: "MASUK" }, wib("06:40"));
    assert.equal(!r1.ok && r1.kode, "QR_DICABUT");
    assert.equal(!r1.ok && r1.siswa?.id, siswa[2]!.id, "petugas tahu kartu milik siapa untuk diamankan");

    const r2 = await pindai(store, piket, { isi: `TNP1-${"A".repeat(22)}`, sesi: "MASUK" }, wib("06:40"));
    assert.equal(!r2.ok && r2.kode, "QR_TIDAK_DIKENAL");
    const r3 = await pindai(store, piket, { isi: "https://contoh.test", sesi: "MASUK" }, wib("06:40"));
    assert.equal(!r3.ok && r3.kode, "FORMAT_QR");

    const s3 = siswa[3]!;
    const isi3 = qr.get(s3.id)!;
    await simpanSiswa(store, admin, { id: s3.id, nis: s3.nis, nama: s3.nama, jenisKelamin: s3.jenisKelamin, kelasId: s3.kelasId, status: "KELUAR" });
    const r4 = await pindai(store, piket, { isi: isi3, sesi: "MASUK" }, wib("06:40"));
    assert.ok(!r4.ok && (r4.kode === "QR_DICABUT" || r4.kode === "SISWA_TIDAK_AKTIF"));

    const presensi = await store.daftarPresensi({ dari: "2026-12-08", sampai: "2026-12-08" });
    assert.equal(presensi.length, 0);
    const kartuBaru = await kartuUntukCetak(store, admin, { siswaId: siswa[2]!.id });
    const ok = await pindai(store, piket, { isi: kartuBaru[0]!.isi!, sesi: "MASUK" }, wib("06:41"));
    assert.ok(ok.ok && ok.jenis === "TERCATAT", "kartu pengganti langsung bisa dipakai");
  });

  it("hari libur dan Minggu ditolak dengan pesan jelas", async () => {
    const { store, siswa, qr, piket } = await siapkan();
    await store.simpanLibur({ tanggal: "2026-12-25", keterangan: "Hari Raya Natal" });
    const libur = await pindai(store, piket, { isi: qr.get(siswa[0]!.id)!, sesi: "MASUK" }, wib("06:40", "2026-12-25"));
    assert.equal(!libur.ok && libur.kode, "HARI_LIBUR");
    const minggu = await pindai(store, piket, { isi: qr.get(siswa[0]!.id)!, sesi: "MASUK" }, wib("06:40", "2026-12-13"));
    assert.equal(!minggu.ok && minggu.kode, "TIDAK_ADA_JADWAL");
  });

  it("hanya guru piket, admin, dan kepala sekolah yang boleh memindai", async () => {
    const { store, siswa, qr, guru, sekretarisA, kepsek } = await siapkan();
    for (const a of [guru, sekretarisA]) {
      await ditolak(pindai(store, a, { isi: qr.get(siswa[0]!.id)!, sesi: "MASUK" }, wib("06:40")), 403);
    }
    const okKepsek = await pindai(store, kepsek, { isi: qr.get(siswa[0]!.id)!, sesi: "MASUK" }, wib("06:40"));
    assert.equal(okKepsek.ok, true);
  });

  it("menolak pindai pulang bila presensi masuk belum tercatat", async () => {
    const { store, siswa, qr, piket } = await siapkan();
    const res = await pindai(store, piket, { isi: qr.get(siswa[0]!.id)!, sesi: "PULANG" }, wib("14:15"));
    assert.equal(res.ok, false);
    assert.equal(!res.ok && res.kode, "BELUM_PRESENSI_MASUK");
    assert.match(res.pesan, /Presensi masuk belum tercatat/);
  });

  it("pindai cadangan lewat NIS dan idempotencyKey bertahan saat diulang", async () => {
    const { store, siswa, piket } = await siapkan();
    const target = siswa[0]!;
    const kunci = "kunci-coba-lagi-01";
    const pertama = await pindai(store, piket, { nis: target.nis, sesi: "MASUK", idempotencyKey: kunci }, wib("06:45"));
    const ulangKunci = await pindai(store, piket, { nis: target.nis, sesi: "MASUK", idempotencyKey: kunci }, wib("06:45"));
    assert.deepEqual(ulangKunci, pertama);
    assert.ok(pertama.ok && pertama.jenis === "TERCATAT" && pertama.metode === "NIS");

    const gakAda = await pindai(store, piket, { nis: "999999999", sesi: "MASUK" }, wib("06:46"));
    assert.equal(!gakAda.ok && gakAda.kode, "QR_TIDAK_DIKENAL");
  });

  it("pindai 20 siswa berurutan cepat tanpa salah catat atau tertukar dan ringkasan akurat", async () => {
    const { store, admin, piket, kelasA } = await siapkan();
    const tambahanQr: string[] = [];
    for (let i = 1; i <= 20; i++) {
      const nis = `202699${String(i).padStart(2, "0")}`;
      const s = await simpanSiswa(store, admin, {
        nis,
        nama: `Siswa Antrean ${i}`,
        jenisKelamin: i % 2 ? "L" : "P",
        kelasId: kelasA.id,
        status: "AKTIF",
      });
      await terbitkanKartu(store, admin, { siswaId: s.id, alasan: null }, wib("05:45"));
      const cetak = await kartuUntukCetak(store, admin, { siswaId: s.id });
      tambahanQr.push(cetak[0]!.isi!);
    }

    const hasilSemua = await Promise.all(
      tambahanQr.map((isi, idx) =>
        pindai(
          store,
          piket,
          { isi, sesi: "MASUK", idempotencyKey: `antrean-masuk-${idx}` },
          wib(idx >= 15 ? "07:08" : "06:42"),
        ),
      ),
    );

    assert.equal(hasilSemua.filter((h) => h.ok && h.jenis === "TERCATAT").length, 20);
    const unikSiswa = new Set(hasilSemua.map((h) => h.siswa?.id));
    assert.equal(unikSiswa.size, 20);

    for (let idx = 0; idx < 5; idx++) {
      const pulang = await pindai(store, piket, { isi: tambahanQr[idx]!, sesi: "PULANG" }, wib("14:10"));
      assert.ok(pulang.ok && pulang.jenis === "TERCATAT" && pulang.sesi === "PULANG");
    }

    const aktivitas = await aktivitasPindaiHariIni(store, piket, wib("14:12"));
    assert.equal(aktivitas.ringkas.hadir, 20);
    assert.equal(aktivitas.ringkas.terlambat, 5);
    assert.equal(aktivitas.ringkas.pulang, 5);
    assert.ok(aktivitas.aktivitas.length <= 20 && aktivitas.aktivitas.length > 0);
  });
});

describe("kriteria penerimaan 4: izin, sakit, koreksi, dan cakupan kelas", () => {
  it("sekretaris mengajukan, wali kelas memverifikasi; wali kelas lain ditolak", async () => {
    const { store, siswa, sekretarisA, waliA, waliB, kelasB } = await siapkan();
    const p = await buatPengajuan(store, sekretarisA, { siswaId: siswa[0]!.id, tanggal: "2026-12-08", jenis: "SAKIT", alasan: "Demam, surat dari orang tua" }, wib("06:30"));
    assert.equal(p.status, "DIAJUKAN");
    assert.equal((await store.ambilPresensi(siswa[0]!.id, "2026-12-08")), null, "belum berlaku sebelum diverifikasi");
    await ditolak(putuskanPengajuan(store, waliB, { id: p.id, keputusan: "SETUJUI" }, wib("06:40")), 403);
    await ditolak(buatPengajuan(store, sekretarisA, { siswaId: siswa.find((s) => s.kelasId === kelasB.id)!.id, tanggal: "2026-12-08", jenis: "IZIN", alasan: "Acara keluarga" }, wib("06:30")), 403);
    const v = await putuskanPengajuan(store, waliA, { id: p.id, keputusan: "SETUJUI" }, wib("06:41"));
    assert.equal(v.status, "DIVERIFIKASI");
    assert.equal((await store.ambilPresensi(siswa[0]!.id, "2026-12-08"))?.status, "SAKIT");
    await ditolak(putuskanPengajuan(store, waliA, { id: p.id, keputusan: "TOLAK", catatan: "ganda" }, wib("06:42")), 409, "SUDAH_DIPUTUSKAN");
    const jejak = await store.daftarJejak({ siswaId: siswa[0]!.id });
    assert.ok(jejak.some((j) => j.aksi === "VERIFIKASI_PENGAJUAN" && j.oleh === "wali.a"));
  });

  it("koreksi hanya oleh piket/admin, wajib alasan, dan tercatat di jejak", async () => {
    const { store, siswa, waliA, piket } = await siapkan();
    await ditolak(koreksiStatus(store, waliA, { siswaId: siswa[0]!.id, tanggal: "2026-12-08", status: "IZIN", alasan: "Salah catat" }, wib("09:00")), 403);
    await ditolak(koreksiStatus(store, piket, { siswaId: siswa[0]!.id, tanggal: "2026-12-08", status: "IZIN", alasan: "x" }, wib("09:00")), 400, "ALASAN_WAJIB");
    const r = await koreksiStatus(store, piket, { siswaId: siswa[0]!.id, tanggal: "2026-12-08", status: "IZIN", alasan: "Surat izin menyusul" }, wib("09:00"));
    assert.deepEqual(r, { sebelum: "BELUM_PRESENSI", sesudah: "IZIN" });
    const [j] = await store.daftarJejak({ siswaId: siswa[0]!.id });
    assert.equal(j?.aksi, "KOREKSI_STATUS");
    assert.equal(j?.alasan, "Surat izin menyusul");
  });

  it("wali kelas tidak bisa membuka riwayat siswa kelas lain kecuali juga guru", async () => {
    const { store, siswa, kelasB, sekretarisA } = await siapkan();
    const sB = siswa.find((s) => s.kelasId === kelasB.id)!;
    await ditolak(riwayatSiswa(store, sekretarisA, sB.id, {}, wib("09:00")), 403);
    await ditolak(detailKelas(store, sekretarisA, kelasB.id, null, wib("09:00")), 403);
  });

  it("pencatatan manual kartu hilang wajib alasan dan menghitung terlambat dari jam yang diisi", async () => {
    const { store, siswa, piket } = await siapkan();
    await ditolak(catatManual(store, piket, { siswaId: siswa[0]!.id, sesi: "MASUK", jenis: "KARTU_HILANG", alasan: "" }, wib("07:30")), 400);
    await ditolak(catatManual(store, piket, { siswaId: siswa[0]!.id, sesi: "MASUK", jam: "07:40", jenis: "KARTU_HILANG", alasan: "Kartu tertinggal" }, wib("07:30")), 400, "JAM_MASA_DEPAN");
    const r = await catatManual(store, piket, { siswaId: siswa[0]!.id, sesi: "MASUK", jam: "07:05", jenis: "KARTU_HILANG", alasan: "Kartu tertinggal di rumah" }, wib("07:30"));
    assert.equal(r.terlambat, true);
    assert.equal(r.menitTerlambat, 5);
    const c = await store.ambilPresensi(siswa[0]!.id, "2026-12-08");
    assert.equal(c?.sumberMasuk, "MANUAL");
    assert.match(c?.catatan ?? "", /Kartu hilang/);
  });
});

describe("finalisasi guru piket", () => {
  it("Belum Presensi menjadi Tanpa Keterangan; ditolak bila ada pengajuan menunggu atau sebelum batas masuk", async () => {
    const { store, siswa, qr, piket, sekretarisA, waliA, kelasA } = await siapkan();
    await pindai(store, piket, { isi: qr.get(siswa[0]!.id)!, sesi: "MASUK" }, wib("06:30"));
    await ditolak(finalisasiKelas(store, piket, { kelasId: kelasA.id, tanggal: "2026-12-08" }, wib("06:59")), 409, "BELUM_LEWAT_BATAS");
    const p = await buatPengajuan(store, sekretarisA, { siswaId: siswa[1]!.id, tanggal: "2026-12-08", jenis: "IZIN", alasan: "Mengurus dokumen" }, wib("06:31"));
    await ditolak(finalisasiKelas(store, piket, { kelasId: kelasA.id, tanggal: "2026-12-08" }, wib("08:00")), 409, "PENGAJUAN_MENUNGGU");
    await putuskanPengajuan(store, waliA, { id: p.id, keputusan: "SETUJUI" }, wib("08:01"));
    const f = await finalisasiKelas(store, piket, { kelasId: kelasA.id, tanggal: "2026-12-08" }, wib("08:02"));
    assert.equal(f.dibuat, 2, "siswa A3 dan A4 belum punya catatan");
    await ditolak(finalisasiKelas(store, piket, { kelasId: kelasA.id, tanggal: "2026-12-08" }, wib("08:03")), 409, "SUDAH_FINAL");
    const d = await detailKelas(store, piket, kelasA.id, "2026-12-08", wib("08:05"));
    assert.deepEqual(
      { h: d.hitungan.hadir, i: d.hitungan.izin, tk: d.hitungan.tanpaKeterangan, b: d.hitungan.belum },
      { h: 1, i: 1, tk: 2, b: 0 },
    );
    // Siswa datang sangat terlambat setelah finalisasi tetap bisa dipindai; jejak mencatat perubahan.
    const late = await pindai(store, piket, { isi: qr.get(siswa[2]!.id)!, sesi: "MASUK" }, wib("09:15"));
    assert.ok(late.ok && late.jenis === "TERCATAT" && late.terlambat);
    const j = await store.daftarJejak({ siswaId: siswa[2]!.id });
    assert.ok(j.some((x) => x.aksi === "PINDAI_MENGGANTI_STATUS" && x.statusSebelum === "TANPA_KETERANGAN"));
  });
});

describe("kriteria penerimaan 5: dasbor, riwayat, dan laporan konsisten", () => {
  it("angka dasbor, riwayat siswa, laporan, dan CSV sama untuk filter yang sama", async () => {
    const { store, siswa, qr, piket, admin, kelasA, kelasB, kepsek } = await siapkan();
    for (const s of siswa.slice(0, 3)) await pindai(store, piket, { isi: qr.get(s.id)!, sesi: "MASUK" }, wib("06:50"));
    await pindai(store, piket, { isi: qr.get(siswa[4]!.id)!, sesi: "MASUK" }, wib("07:20"));
    await koreksiStatus(store, admin, { siswaId: siswa[5]!.id, tanggal: "2026-12-08", status: "SAKIT", alasan: "Surat dokter" }, wib("08:00"));
    await finalisasiKelas(store, piket, { kelasId: kelasA.id, tanggal: "2026-12-08" }, wib("10:00"));
    await finalisasiKelas(store, piket, { kelasId: kelasB.id, tanggal: "2026-12-08" }, wib("10:00"));

    const r = await ringkasan(store, kepsek, "2026-12-08", wib("10:05"));
    const l = await laporan(store, kepsek, { dari: "2026-12-08", sampai: "2026-12-08" }, wib("10:05"));
    assert.deepEqual(r.total, l.total);
    assert.deepEqual(r.total, { total: 7, hadir: 4, terlambat: 1, izin: 0, sakit: 1, tanpaKeterangan: 2, belum: 0 });
    assert.equal(r.tingkat, l.tingkat);
    assert.equal(l.tingkat, 57.1);

    const sumKelas = l.perKelas.reduce((a, k) => a + k.hitungan.hadir, 0);
    const sumSiswa = l.perSiswa.reduce((a, k) => a + k.hitungan.hadir, 0);
    assert.equal(sumKelas, l.total.hadir);
    assert.equal(sumSiswa, l.total.hadir);

    const rw = await riwayatSiswa(store, kepsek, siswa[4]!.id, { dari: "2026-12-08", sampai: "2026-12-08" }, wib("10:05"));
    const dariLaporan = l.perSiswa.find((x) => x.siswaId === siswa[4]!.id)!;
    assert.deepEqual(rw.hitungan, dariLaporan.hitungan);

    const csv = laporanKeCsv(l, "rekap");
    assert.ok(csv.startsWith("﻿"));
    const total = csv.split("\r\n").find((b) => b.startsWith(";TOTAL"))!;
    assert.equal(total, ";TOTAL;;4;1;0;1;2;0;57,1");
  });

  it("wali kelas hanya bisa mengunduh laporan kelas binaannya", async () => {
    const { store, waliA, kelasA, kelasB } = await siapkan();
    const l = await laporan(store, waliA, { dari: "2026-12-08", sampai: "2026-12-08" }, wib("10:00"));
    assert.deepEqual(l.perKelas.map((k) => k.kelasId), [kelasA.id]);
    await ditolak(laporan(store, waliA, { dari: "2026-12-08", sampai: "2026-12-08", kelasId: kelasB.id }, wib("10:00")), 403);
  });

  it("CSV menetralkan isi yang bisa dianggap rumus oleh Excel", async () => {
    const { store, admin, kelasA } = await siapkan();
    await simpanSiswa(store, admin, { nis: "UJI-F-1", nama: "=HYPERLINK(1)", jenisKelamin: "L", kelasId: kelasA.id, status: "AKTIF" });
    const l = await laporan(store, admin, { dari: "2026-12-08", sampai: "2026-12-08" }, wib("10:00"));
    assert.ok(laporanKeCsv(l, "rekap").includes("'=HYPERLINK(1)"));
  });
});

describe("kartu QR", () => {
  it("mencabut kartu wajib alasan; wali kelas hanya bisa mencetak kartu kelasnya", async () => {
    const { store, siswa, admin, waliA, kelasA } = await siapkan();
    await ditolak(cabutKartu(store, admin, { siswaId: siswa[0]!.id, alasan: "" }), 400);
    await cabutKartu(store, admin, { siswaId: siswa[0]!.id, alasan: "Kartu rusak" });
    const cetak = await kartuUntukCetak(store, waliA, {});
    assert.ok(cetak.every((k) => siswa.find((s) => s.id === k.siswaId)?.kelasId === kelasA.id));
    assert.equal(cetak.find((k) => k.siswaId === siswa[0]!.id)?.isi, null);
    await ditolak(terbitkanKartu(store, waliA, { siswaId: siswa[0]!.id }), 403);
  });

  it("Kepala Sekolah bisa mencetak kartu QR, tambah siswa otomatis membuat QR, generate ulang mengganti QR, dan hapus massal bekerja", async () => {
    const { store, admin, kelasA } = await siapkan();
    const kepsek = bentukAktor({ sub: "k1", username: "kepsek", nama: "Kepala Sekolah", peran: ["KEPALA_SEKOLAH"] }, TUGAS_KOSONG);
    const baru = await simpanSiswa(store, kepsek, {
      nis: "2627.10.999",
      nama: "Siswa Baru Auto QR",
      jenisKelamin: "P",
      kelasId: kelasA.id,
      status: "AKTIF",
    });
    assert.equal(baru.kartuAktif, true);
    const cetak1 = await kartuUntukCetak(store, kepsek, { siswaId: baru.id });
    assert.equal(cetak1.length, 1);
    assert.ok(cetak1[0]!.isi?.startsWith("TNP1-"));

    const ganti = await terbitkanKartu(store, kepsek, { siswaId: baru.id });
    assert.equal(ganti.menggantikan, true);
    const cetak2 = await kartuUntukCetak(store, kepsek, { siswaId: baru.id });
    assert.ok(cetak2[0]!.isi && cetak2[0]!.isi !== cetak1[0]!.isi);

    const hapus = await hapusSiswaMassal(store, admin, [baru.id]);
    assert.equal(hapus.terhapus, 1);
    assert.equal((await kartuUntukCetak(store, kepsek, { siswaId: baru.id })).length, 0);
  });
});
