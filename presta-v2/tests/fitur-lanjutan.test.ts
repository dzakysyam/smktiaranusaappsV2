import assert from "node:assert/strict";
import { generateKeyPairSync, createSign } from "node:crypto";
import net from "node:net";
import { after, before, describe, it } from "node:test";
import { normalisasiNoWa, samarkanNo, susunPesan } from "../src/domain/kontak";
import { sebaranJamMasuk } from "../src/domain/analitik";
import { argumenPgDump, namaBerkas, pilihUntukDihapus } from "../src/lib/cadangan";
import { _resetBatasLaju, bolehLewat } from "../src/lib/batas-laju";
import { bacaKonfigIntegrasi, rekapUntukLayanan, SCOPE_REKAP, verifikasiTokenLayanan } from "../src/lib/integrasi-layanan";
import { finalisasiKelas, GalatLayanan, pindai } from "../src/lib/layanan";
import { analitik } from "../src/lib/layanan-analitik";
import { buatTautanKontak, cabutTautanKontak, infoTautan, isiKontakOrangTua, kirimUji, kontakSiswa, simpanJenisNotifikasi, simpanKontakPetugas } from "../src/lib/layanan-kontak";
import { kirimAntreanNotifikasi } from "../src/lib/notifikasi/antrean";
import { bacaKonfigNotifikasi, kirimWa } from "../src/lib/notifikasi/penyedia";
import { kirimEmailSmtp, susunMime } from "../src/lib/notifikasi/smtp";
import { siapkan, wib } from "./helpers";

/** Semua nomor, email, dan nama di berkas ini sintetis. */
async function ditolak(p: Promise<unknown>, status: number, kode?: string) {
  await assert.rejects(p, (e: unknown) => {
    assert.ok(e instanceof GalatLayanan, `bukan GalatLayanan: ${String(e)}`);
    assert.equal(e.status, status);
    if (kode) assert.equal(e.kode, kode);
    return true;
  });
}

const kontakUji = { nama: "Ibu Sintetis", hubungan: "IBU" as const, noWa: "0812-0000-1111", email: null, kirimWa: true, kirimEmail: false };

describe("kontak: nomor WhatsApp", () => {
  it("normalisasi bentuk umum nomor Indonesia ke 628…", () => {
    assert.equal(normalisasiNoWa("0812 0000 1111"), "6281200001111");
    assert.equal(normalisasiNoWa("+62 812-0000-1111"), "6281200001111");
    assert.equal(normalisasiNoWa("81200001111"), "6281200001111");
    assert.equal(normalisasiNoWa("021 555 1234"), null, "telepon rumah ditolak");
    assert.equal(normalisasiNoWa("0812"), null);
    assert.equal(normalisasiNoWa("08abc"), null);
    assert.equal(samarkanNo("6281200001111"), "62812****1111");
  });
  it("isi pesan terlambat memuat nama, kelas, jam, menit, dan cara berhenti", () => {
    const p = susunPesan("TERLAMBAT", { namaSekolah: "SMK Uji", namaSiswa: "Siswa Sintetis A1", kelas: "X UJI 1", tanggal: "2026-12-08", jam: "07:12", menitTerlambat: 12 });
    assert.match(p.isi, /Siswa Sintetis A1 \(X UJI 1\) tercatat tiba pukul 07:12 WIB, Selasa, 8 Desember 2026, terlambat 12 menit/);
    assert.match(p.isi, /hubungi wali kelas/);
    assert.doesNotMatch(p.isi, /[\u{1F300}-\u{1FAFF}]/u, "tanpa emoji");
  });
});

describe("kontak orang tua: akses dan tautan", () => {
  it("wali kelas hanya mengelola siswa kelas binaannya; maksimal 3 kontak; nomor ganda ditolak", async () => {
    const { store, siswa, waliA, guru, sekretarisA } = await siapkan();
    const a1 = siswa[0]!;
    const b1 = siswa[4]!;
    const k = await simpanKontakPetugas(store, waliA, { siswaId: a1.id, ...kontakUji, persetujuan: true }, wib("08:00"));
    assert.equal(k.noWa, "6281200001111");
    assert.ok(k.persetujuanPada);
    await ditolak(simpanKontakPetugas(store, waliA, { siswaId: b1.id, ...kontakUji, persetujuan: true }), 403, "DI_LUAR_KELAS");
    await ditolak(kontakSiswa(store, guru, a1.id), 403);
    await ditolak(kontakSiswa(store, sekretarisA, a1.id), 403);
    await ditolak(simpanKontakPetugas(store, waliA, { siswaId: a1.id, ...kontakUji, nama: "Ayah", hubungan: "AYAH", persetujuan: true }), 409, "NOMOR_SUDAH_ADA");
    await simpanKontakPetugas(store, waliA, { siswaId: a1.id, ...kontakUji, nama: "Ayah Sintetis", hubungan: "AYAH", noWa: "081200002222", persetujuan: false });
    await simpanKontakPetugas(store, waliA, { siswaId: a1.id, ...kontakUji, nama: "Wali Sintetis", hubungan: "WALI", noWa: "081200003333", persetujuan: true });
    await ditolak(simpanKontakPetugas(store, waliA, { siswaId: a1.id, ...kontakUji, nama: "Lain", noWa: "081200004444", persetujuan: true }), 409, "KONTAK_PENUH");
    const d = await kontakSiswa(store, waliA, a1.id, wib("08:00"), bacaKonfigNotifikasi({}));
    assert.equal(d.kontak.length, 3);
    assert.equal(d.kontak.find((x) => x.hubungan === "AYAH")!.persetujuanPada, null);
    assert.equal(d.notifikasi.aktif, false);
  });

  it("tautan: orang tua mengisi sendiri dengan persetujuan; batas pakai, cabut, dan kedaluwarsa dihormati", async () => {
    const { store, siswa, waliA } = await siapkan();
    const a1 = siswa[0]!;
    const t = await buatTautanKontak(store, waliA, a1.id, wib("08:00"));
    assert.match(t.kode, /^[A-Za-z0-9_-]{24}$/);
    const info = await infoTautan(store, t.kode, wib("09:00"));
    assert.equal(info.namaSiswa, a1.nama);
    assert.equal(info.sisaPakai, 3);
    await ditolak(isiKontakOrangTua(store, t.kode, { ...kontakUji, setuju: false }, wib("09:00")), 400, "PERSETUJUAN_WAJIB");
    const r = await isiKontakOrangTua(store, t.kode, { ...kontakUji, setuju: true }, wib("09:00"));
    assert.equal(r.noWa, "62812****1111", "balasan hanya nomor tersamar");
    const kontak = await store.daftarKontak([a1.id]);
    assert.equal(kontak.length, 1);
    assert.equal(kontak[0]!.sumber, "ORANG_TUA");
    assert.ok(kontak[0]!.persetujuanPada);
    // Ibu mengisi ulang nomor baru: kontak yang sama diperbarui, bukan bertambah
    await isiKontakOrangTua(store, t.kode, { ...kontakUji, noWa: "081200009999", setuju: true }, wib("09:05"));
    assert.equal((await store.daftarKontak([a1.id])).length, 1);
    await isiKontakOrangTua(store, t.kode, { ...kontakUji, nama: "Ayah Sintetis", hubungan: "AYAH", noWa: "081200002222", setuju: true }, wib("09:10"));
    await ditolak(isiKontakOrangTua(store, t.kode, { ...kontakUji, nama: "Wali", hubungan: "WALI", noWa: "081200003333", setuju: true }, wib("09:20")), 404, "TAUTAN_TIDAK_BERLAKU");
    await ditolak(infoTautan(store, "kode-salah-yang-cukup-panjang-123", wib("09:00")), 404);
    const t2 = await buatTautanKontak(store, waliA, a1.id, wib("10:00"));
    await ditolak(infoTautan(store, t.kode, wib("10:01")), 404, "TAUTAN_TIDAK_BERLAKU");
    await cabutTautanKontak(store, waliA, a1.id, wib("10:02"));
    await ditolak(infoTautan(store, t2.kode, wib("10:03")), 404);
    const t3 = await buatTautanKontak(store, waliA, a1.id, wib("10:05"));
    await ditolak(infoTautan(store, t3.kode, new Date(wib("10:05").getTime() + 15 * 86_400_000)), 404, "TAUTAN_TIDAK_BERLAKU");
  });
});

describe("notifikasi orang tua", () => {
  const envLama = { ...process.env };
  before(() => {
    Object.assign(process.env, { NOTIF_AKTIF: "1", NOTIF_WA_PENYEDIA: "fonnte", NOTIF_WA_TOKEN: "token-uji", NOTIF_NAMA_SEKOLAH: "SMK Uji" });
  });
  after(() => {
    for (const k of ["NOTIF_AKTIF", "NOTIF_WA_PENYEDIA", "NOTIF_WA_TOKEN", "NOTIF_NAMA_SEKOLAH"]) {
      if (envLama[k] === undefined) delete process.env[k];
      else process.env[k] = envLama[k];
    }
  });

  it("nonaktif bawaan: tanpa NOTIF_AKTIF tidak ada pesan diantrekan", async () => {
    const { store, siswa, qr, piket, waliA } = await siapkan();
    await simpanKontakPetugas(store, waliA, { siswaId: siswa[0]!.id, ...kontakUji, persetujuan: true }, wib("05:30"));
    process.env.NOTIF_AKTIF = "0";
    try {
      await pindai(store, piket, { isi: qr.get(siswa[0]!.id)!, sesi: "MASUK" }, wib("07:20"));
      assert.equal((await store.daftarNotifikasiTerbaru(10)).length, 0);
    } finally {
      process.env.NOTIF_AKTIF = "1";
    }
  });

  it("terlambat dan TK diantrekan sekali per kontak yang setuju; tepat waktu tidak (bawaan)", async () => {
    const { store, siswa, qr, piket, waliA, kelasA } = await siapkan();
    const [a1, a2, a3] = siswa;
    await simpanKontakPetugas(store, waliA, { siswaId: a1!.id, ...kontakUji, persetujuan: true }, wib("05:30"));
    await simpanKontakPetugas(store, waliA, { siswaId: a2!.id, ...kontakUji, noWa: "081200005555", persetujuan: false }, wib("05:30"));
    await simpanKontakPetugas(store, waliA, { siswaId: a3!.id, ...kontakUji, noWa: "081200006666", persetujuan: true }, wib("05:30"));
    await pindai(store, piket, { isi: qr.get(a1!.id)!, sesi: "MASUK" }, wib("07:12"));
    await pindai(store, piket, { isi: qr.get(a1!.id)!, sesi: "MASUK" }, wib("07:13"));
    await pindai(store, piket, { isi: qr.get(a2!.id)!, sesi: "MASUK" }, wib("07:15"));
    await pindai(store, piket, { isi: qr.get(siswa[3]!.id)!, sesi: "MASUK" }, wib("06:40"));
    let antre = await store.daftarNotifikasiTerbaru(20);
    assert.equal(antre.length, 1, "hanya a1: a2 belum setuju, pindai ulang tidak menggandakan");
    assert.equal(antre[0]!.jenis, "TERLAMBAT");
    assert.equal(antre[0]!.tujuan, "6281200001111");
    assert.match(antre[0]!.isi, /terlambat 12 menit/);
    // a3 tidak dipindai -> TK saat finalisasi hari ini
    await finalisasiKelas(store, piket, { kelasId: kelasA.id, tanggal: "2026-12-08" }, wib("08:00"));
    antre = await store.daftarNotifikasiTerbaru(20);
    const tk = antre.filter((n) => n.jenis === "TANPA_KETERANGAN");
    assert.equal(tk.length, 1);
    assert.equal(tk[0]!.tujuan, "6281200006666");
  });

  it("pengaturan jenis dihormati: MASUK aktif mengirim untuk tepat waktu", async () => {
    const { store, siswa, qr, piket, waliA, admin } = await siapkan();
    await simpanKontakPetugas(store, waliA, { siswaId: siswa[0]!.id, ...kontakUji, persetujuan: true }, wib("05:30"));
    await simpanJenisNotifikasi(store, admin, { MASUK: true, TERLAMBAT: false });
    await ditolak(simpanJenisNotifikasi(store, waliA, { MASUK: false }), 403);
    await pindai(store, piket, { isi: qr.get(siswa[0]!.id)!, sesi: "MASUK" }, wib("06:30"));
    const antre = await store.daftarNotifikasiTerbaru(5);
    assert.equal(antre.length, 1);
    assert.equal(antre[0]!.jenis, "MASUK");
  });

  it("pengirim: sukses, galat sementara diulang, galat permanen dan pesan basi tidak diulang", async () => {
    const { store, siswa, qr, piket, waliA } = await siapkan();
    for (const [i, s] of siswa.slice(0, 3).entries()) {
      await simpanKontakPetugas(store, waliA, { siswaId: s.id, ...kontakUji, noWa: `08120000700${i}`, persetujuan: true }, wib("05:30"));
      await pindai(store, piket, { isi: qr.get(s.id)!, sesi: "MASUK" }, wib("07:10"));
    }
    const permintaan: { url: string; auth: string | null; body: string }[] = [];
    let n = 0;
    const palsu = (async (url: string, init: RequestInit) => {
      permintaan.push({ url, auth: new Headers(init.headers).get("authorization"), body: String(init.body) });
      n += 1;
      if (n === 1) return new Response(JSON.stringify({ status: true }), { status: 200 });
      if (n === 2) return new Response("gangguan", { status: 502 });
      return new Response(JSON.stringify({ status: false, reason: "target invalid" }), { status: 200 });
    }) as typeof fetch;
    const konfig = bacaKonfigNotifikasi();
    const h = await kirimAntreanNotifikasi(store, konfig, { fetchImpl: palsu, now: () => wib("07:11"), tidur: async () => undefined });
    assert.deepEqual(h, { terkirim: 1, gagal: 1, diulang: 1, diproses: 3 });
    assert.equal(permintaan[0]!.url, "https://api.fonnte.com/send");
    assert.equal(permintaan[0]!.auth, "token-uji", "Fonnte: token tanpa Bearer");
    const body = new URLSearchParams(permintaan[0]!.body);
    assert.equal(body.get("countryCode"), "62");
    assert.match(body.get("target")!, /^6281200007\d{3}$/);
    const semua = await store.daftarNotifikasiTerbaru(5);
    assert.equal(semua.filter((x) => x.status === "TERKIRIM").length, 1);
    const ulang = semua.find((x) => x.status === "MENUNGGU")!;
    assert.equal(ulang.percobaan, 1);
    assert.ok(ulang.berikutnya > wib("07:11").toISOString(), "dijadwalkan ulang");
    // 7 jam kemudian: pesan yang masih tertahan dianggap basi
    const h2 = await kirimAntreanNotifikasi(store, konfig, { fetchImpl: palsu, now: () => wib("14:30"), tidur: async () => undefined });
    assert.equal(h2.gagal, 1);
    assert.match((await store.daftarNotifikasiTerbaru(5)).find((x) => x.id === ulang.id)!.galatTerakhir!, /Kedaluwarsa/);
  });

  it("Wablas memakai token.secret dan form phone/message", async () => {
    let auth = "";
    let body = "";
    await kirimWa({ penyedia: "wablas", token: "tok", secret: "rahasia", url: "https://deu.wablas.com/api/send-message" }, "6281200001111", "halo", (async (_u: string, i: RequestInit) => {
      auth = new Headers(i.headers).get("authorization")!;
      body = String(i.body);
      return new Response(JSON.stringify({ status: true }));
    }) as typeof fetch);
    assert.equal(auth, "tok.rahasia");
    assert.equal(new URLSearchParams(body).get("phone"), "6281200001111");
  });

  it("kirim uji hanya admin, dan menolak bila penyedia belum diatur", async () => {
    const { store, admin, waliA } = await siapkan();
    await ditolak(kirimUji(store, waliA, { kanal: "WA", tujuan: "081200001111" }), 403);
    await ditolak(kirimUji(store, admin, { kanal: "EMAIL", tujuan: "ortu@contoh.sch.id" }, new Date(), bacaKonfigNotifikasi({ NOTIF_AKTIF: "1" })), 409, "SMTP_BELUM_DIATUR");
    const r = await kirimUji(store, admin, { kanal: "WA", tujuan: "081200001111" }, new Date(), bacaKonfigNotifikasi(), (async () => new Response(JSON.stringify({ status: true }))) as unknown as typeof fetch);
    assert.equal(r.tujuan, "62812****1111");
  });
});

describe("SMTP", () => {
  function serverPalsu(opsi: { starttls: boolean }) {
    const diterima: string[] = [];
    const server = net.createServer((s) => {
      let data = false;
      let buf = "";
      s.write("220 uji ESMTP\r\n");
      s.on("data", (d) => {
        buf += d.toString("utf8");
        let i: number;
        while ((i = buf.indexOf("\r\n")) >= 0) {
          const baris = buf.slice(0, i);
          buf = buf.slice(i + 2);
          if (data) {
            if (baris === ".") {
              data = false;
              s.write("250 OK antre\r\n");
            } else diterima.push(baris);
            continue;
          }
          if (baris.startsWith("EHLO")) s.write(`250-uji\r\n${opsi.starttls ? "250-STARTTLS\r\n" : ""}250 AUTH PLAIN LOGIN\r\n`);
          else if (baris.startsWith("AUTH PLAIN")) {
            diterima.push(`AUTH:${Buffer.from(baris.slice(11), "base64").toString("utf8").split("\0").join("|")}`);
            s.write("235 OK\r\n");
          } else if (baris.startsWith("MAIL FROM") || baris.startsWith("RCPT TO")) s.write("250 OK\r\n");
          else if (baris === "DATA") {
            data = true;
            s.write("354 lanjut\r\n");
          } else if (baris === "QUIT") {
            s.write("221 bye\r\n");
            s.end();
          } else s.write("500 ?\r\n");
        }
      });
    });
    return new Promise<{ port: number; diterima: string[]; tutup: () => void }>((r) =>
      server.listen(0, "127.0.0.1", () => r({ port: (server.address() as net.AddressInfo).port, diterima, tutup: () => server.close() })),
    );
  }

  it("mengirim email UTF-8 base64 dengan AUTH PLAIN (server uji tanpa TLS diizinkan eksplisit)", async () => {
    const sv = await serverPalsu({ starttls: false });
    try {
      await kirimEmailSmtp(
        { host: "127.0.0.1", port: sv.port, secure: false, user: "presta", pass: "sandi-uji", from: "PRESTA <presta@contoh.sch.id>", izinkanTanpaTls: true, batasWaktuMs: 3000 },
        { ke: "ortu@contoh.sch.id", subjek: "Siswa tiba terlambat · SMK Uji", isi: "Baris satu\nBaris dua é" },
      );
      assert.ok(sv.diterima.includes("AUTH:|presta|sandi-uji"));
      assert.ok(sv.diterima.some((b) => b.startsWith("Subject: =?UTF-8?B?")));
      const kosong = sv.diterima.indexOf("");
      const isi = Buffer.from(sv.diterima.slice(kosong + 1).join(""), "base64").toString("utf8");
      assert.equal(isi, "Baris satu\r\nBaris dua é");
    } finally {
      sv.tutup();
    }
  });

  it("tidak mengirim sandi tanpa TLS", async () => {
    const sv = await serverPalsu({ starttls: false });
    try {
      await assert.rejects(
        kirimEmailSmtp({ host: "127.0.0.1", port: sv.port, secure: false, user: "presta", pass: "x", from: "presta@contoh.sch.id", batasWaktuMs: 3000 }, { ke: "a@contoh.sch.id", subjek: "s", isi: "i" }),
        /tidak mendukung TLS/,
      );
      assert.ok(!sv.diterima.some((b) => b.startsWith("AUTH")));
    } finally {
      sv.tutup();
    }
  });

  it("header tidak bisa disisipi baris baru", () => {
    const m = susunMime({ from: "presta@contoh.sch.id" }, { ke: "a@contoh.sch.id\r\nBcc: x@jahat.test", subjek: "s\r\nX: y", isi: "i" });
    assert.doesNotMatch(m, /\r\nBcc:/);
    assert.doesNotMatch(m, /\r\nX: y/);
  });
});

describe("analitik", () => {
  it("sering terlambat, pola per hari, jam kedatangan, dan akses per peran", async () => {
    const { store, siswa, qr, piket, kelasA, kelasB, waliA, sekretarisA, guru, kepsek } = await siapkan();
    // Senin 30 Nov s.d. Jumat 4 Des: A1 terlambat tiap hari, A2 Senin saja, lainnya tepat waktu
    for (const t of ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]) {
      for (const s of siswa) {
        const telat = s === siswa[0] || (s === siswa[1] && t === "2026-11-30");
        await pindai(store, piket, { isi: qr.get(s.id)!, sesi: "MASUK" }, wib(telat ? "07:15" : "06:35", t));
      }
      await finalisasiKelas(store, piket, { kelasId: kelasA.id, tanggal: t }, wib("09:00", t));
      await finalisasiKelas(store, piket, { kelasId: kelasB.id, tanggal: t }, wib("09:00", t));
    }
    const a = await analitik(store, kepsek, { dari: "2026-11-30", sampai: "2026-12-04" }, wib("12:00", "2026-12-04"));
    assert.equal(a.jumlahHariEfektif, 5);
    assert.equal(a.seringTerlambat[0]!.nis, siswa[0]!.nis);
    assert.equal(a.seringTerlambat[0]!.kali, 5);
    assert.equal(a.seringTerlambat[0]!.rataMenit, 15);
    const senin = a.polaHari.find((p) => p.hari === 1)!;
    assert.equal(senin.hitungan.terlambat, 2);
    assert.equal(a.jamMasuk.find((k) => k.mulai === "07:10")!.terlambat, 6);
    assert.equal(a.perluPerhatian[0]!.nis, siswa[0]!.nis, "5x terlambat melewati ambang");
    assert.equal(a.tingkat, 100);
    const w = await analitik(store, waliA, { dari: "2026-11-30", sampai: "2026-12-04" }, wib("12:00", "2026-12-04"));
    assert.equal(w.jumlahSiswa, 4, "wali hanya kelas binaan");
    await ditolak(analitik(store, waliA, { dari: "2026-11-30", sampai: "2026-12-04", kelasId: kelasB.id }), 403);
    await ditolak(analitik(store, sekretarisA, { dari: "2026-11-30", sampai: "2026-12-04" }), 403);
    await ditolak(analitik(store, guru, { dari: "2026-11-30", sampai: "2026-12-04" }), 403);
  });

  it("sebaran jam: kedatangan di luar rentang digabung ke kolom tepi", () => {
    const k = sebaranJamMasuk([
      { siswaId: "a", tanggal: "2026-12-08", status: "HADIR", terlambat: false, menitTerlambat: 0, jamMasuk: "2026-12-07T22:30:00.000Z", jamPulang: null, sumberMasuk: "QR", catatan: null },
      { siswaId: "b", tanggal: "2026-12-08", status: "HADIR", terlambat: true, menitTerlambat: 90, jamMasuk: "2026-12-08T01:30:00.000Z", jamPulang: null, sumberMasuk: "QR", catatan: null },
    ]);
    assert.equal(k[0]!.jumlah, 1, "05:30 masuk kolom 06:00");
    assert.equal(k[k.length - 1]!.terlambat, 1, "08:30 masuk kolom terakhir");
  });
});

describe("integrasi eRapor", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const env = { OIDC_ISSUER: "https://humanis.contoh.sch.id", SERVICE_PRIVATE_KEY_PEM: pem, OIDC_SERVICE_AUDIENCE: "smk-tiara-nusa-services" };
  function token(isi: Record<string, unknown>, typ = "service+jwt") {
    const b = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const h = b({ alg: "RS256", typ });
    const p = b({ iss: env.OIDC_ISSUER, sub: "erapor-v2", aud: env.OIDC_SERVICE_AUDIENCE, scope: SCOPE_REKAP, iat: now, exp: now + 120, ...isi });
    const s = createSign("RSA-SHA256");
    s.update(`${h}.${p}`);
    return `Bearer ${h}.${p}.${s.sign(privateKey).toString("base64url")}`;
  }

  it("token service+jwt sah diterima; typ, scope, subjek, audiens, dan kedaluwarsa diperiksa", () => {
    const k = bacaKonfigIntegrasi(env);
    assert.equal(verifikasiTokenLayanan(token({}), SCOPE_REKAP, k).sub, "erapor-v2");
    assert.throws(() => verifikasiTokenLayanan(token({}, "JWT"), SCOPE_REKAP, k), /tidak valid/);
    assert.throws(() => verifikasiTokenLayanan(token({ scope: "reports:submit" }), SCOPE_REKAP, k), /Scope/);
    assert.throws(() => verifikasiTokenLayanan(token({ sub: "sentra-tu" }), SCOPE_REKAP, k), /tidak diizinkan/);
    assert.throws(() => verifikasiTokenLayanan(token({ aud: "lain" }), SCOPE_REKAP, k), /tidak valid/);
    assert.throws(() => verifikasiTokenLayanan(token({ exp: 1 }), SCOPE_REKAP, k), /tidak valid/);
    assert.throws(() => verifikasiTokenLayanan(null, SCOPE_REKAP, k), /wajib/);
    assert.throws(() => verifikasiTokenLayanan(token({}), SCOPE_REKAP, bacaKonfigIntegrasi({})), /belum diatur/);
    const palsu = token({}).replace(/.$/, (c) => (c === "A" ? "B" : "A"));
    assert.throws(() => verifikasiTokenLayanan(palsu.slice(0, -10) + "AAAAAAAAAA", SCOPE_REKAP, k), /tidak valid/);
  });

  it("rekap per siswa tanpa jam atau catatan, bisa disaring per kelas dan NIS", async () => {
    const { store, siswa, qr, piket, kelasA } = await siapkan();
    await pindai(store, piket, { isi: qr.get(siswa[0]!.id)!, sesi: "MASUK" }, wib("07:05", "2026-12-07"));
    await finalisasiKelas(store, piket, { kelasId: kelasA.id, tanggal: "2026-12-07" }, wib("09:00", "2026-12-07"));
    const r = await rekapUntukLayanan(store, { dari: "2026-12-07", sampai: "2026-12-07", kelas: "x uji 1" }, wib("12:00", "2026-12-07"));
    assert.equal(r.siswa.length, 4);
    const a1 = r.siswa.find((s) => s.nis === siswa[0]!.nis)!;
    assert.deepEqual({ hadir: a1.hadir, terlambat: a1.terlambat, tk: a1.tanpaKeterangan }, { hadir: 1, terlambat: 1, tk: 0 });
    assert.equal(r.siswa.find((s) => s.nis === siswa[1]!.nis)!.tanpaKeterangan, 1);
    assert.ok(!("jamMasuk" in a1));
    const satu = await rekapUntukLayanan(store, { dari: "2026-12-07", sampai: "2026-12-07", nis: [siswa[1]!.nis] }, wib("12:00", "2026-12-07"));
    assert.equal(satu.siswa.length, 1);
    await ditolak(rekapUntukLayanan(store, { dari: "2026-01-01", sampai: "2026-12-31" }), 400, "RENTANG_TERLALU_PANJANG");
  });
});

describe("cadangan dan batas laju", () => {
  it("argumen pg_dump: parameter Prisma dibuang, sandi lewat PGPASSWORD, skema dipakai", () => {
    const a = argumenPgDump("postgresql://presta_app:s%40ndi@db.local:6543/sekolah?schema=presta&connection_limit=10", "/tmp/x.dump");
    assert.ok(a.args.includes("--schema=presta"));
    assert.ok(a.args.includes("sekolah"));
    assert.ok(!a.args.join(" ").includes("s@ndi"), "sandi tidak di argumen");
    assert.equal(a.env.PGPASSWORD, "s@ndi");
    assert.ok(!a.args.join(" ").includes("connection_limit"));
    assert.throws(() => argumenPgDump("mysql://x@y/z", "/tmp/x"), /PostgreSQL/);
  });
  it("nama berkas WIB dan rotasi menyisakan minimal 3 terbaru", () => {
    assert.equal(namaBerkas(new Date("2026-12-08T16:30:00Z")), "presta-20261208-2330.dump");
    const hari = (n: number) => new Date(Date.UTC(2026, 11, 8) - n * 86_400_000);
    const berkas = [0, 1, 2, 20, 30].map((n) => ({ nama: namaBerkas(hari(n)), diubah: hari(n) })).concat([{ nama: "catatan.txt", diubah: hari(99) }]);
    assert.deepEqual(pilihUntukDihapus(berkas, hari(0), 14).length, 2);
    assert.deepEqual(pilihUntukDihapus(berkas.slice(3, 5), hari(0), 14), [], "kurang dari 3 berkas: tidak ada yang dihapus");
  });
  it("batas laju per kunci", () => {
    _resetBatasLaju();
    for (let i = 0; i < 3; i++) assert.ok(bolehLewat("ip", 3, 1000, 0));
    assert.equal(bolehLewat("ip", 3, 1000, 10), false);
    assert.ok(bolehLewat("ip", 3, 1000, 1001));
  });
});
