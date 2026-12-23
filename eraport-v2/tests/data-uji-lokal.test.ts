import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { pasangStore } from "../src/lib/store";
import { buatDataUjiLokal } from "../src/lib/store/demo-lokal";
import { MemoryStore } from "../src/lib/store/memory";
import { createSessionCookieValue, SESSION_COOKIE_NAME } from "../src/lib/session";

const ORIGIN = "http://localhost:3304";
process.env.APP_ORIGIN = ORIGIN;

beforeEach(() => {
  pasangStore(new MemoryStore(buatDataUjiLokal()));
  delete process.env.ERAPORT_CR003_DISETUJUI;
});

const req = (url: string, init: RequestInit & { cookie?: string; origin?: string } = {}) => {
  const headers = new Headers(init.headers);
  if (init.cookie) headers.set("cookie", init.cookie);
  if (init.origin) headers.set("origin", init.origin);
  const { cookie: _c, origin: _o, signal, ...rest } = init;
  void _c;
  void _o;
  return new NextRequest(new URL(url, ORIGIN).toString(), { ...rest, signal: signal ?? undefined, headers });
};

const sesi = (peran: string) =>
  `${SESSION_COOKIE_NAME}=${createSessionCookieValue({ sub: `sub-${peran}`, nama: `Uji ${peran}`, peran: peran as never })}`;

describe("Data uji lokal & monitoring Kepala Sekolah", () => {
  it("Kepala Sekolah melihat periode aktif, ranking dengan tie, siswa bawah ambang, dan notifikasi belum dibaca", async () => {
    const ks = sesi("KEPALA_SEKOLAH");
    const { GET: getRingkasan } = await import("../src/app/api/v1/ringkasan/route");
    const { GET: getKlasemen } = await import("../src/app/api/v1/klasemen/route");
    const { GET: getBawah } = await import("../src/app/api/v1/bawah-ambang/route");
    const { GET: getNotif } = await import("../src/app/api/v1/notifikasi/route");

    const rRing = await getRingkasan(req("/api/v1/ringkasan", { cookie: ks }));
    assert.equal(rRing.status, 200);
    const ring = (await rRing.json()) as {
      periode: { id: string; label: string } | null;
      hitungan: { kelas: number; siswaAktif: number; siswaNonaktif: number; mapel: number };
      bawahAmbang: { jumlahSiswa: number };
    };
    assert.match(ring.periode?.label ?? "", /2026\/2027/);
    assert.equal(ring.hitungan.kelas, 3);
    assert.equal(ring.hitungan.siswaAktif, 25);
    assert.equal(ring.hitungan.siswaNonaktif, 2);
    assert.ok(ring.bawahAmbang.jumlahSiswa >= 2);

    const rKlas = await getKlasemen(req("/api/v1/klasemen?cakupan=kelas&nilai=uji-k-xa", { cookie: ks }));
    assert.equal(rKlas.status, 200);
    const klas = (await rKlas.json()) as { daftar: { nama: string; peringkat: number; rataRata: number }[] };
    assert.equal(klas.daftar[0]?.nama, "Siswa Uji 01");
    assert.equal(klas.daftar[0]?.peringkat, 1);
    assert.equal(klas.daftar[1]?.peringkat, 2);
    assert.equal(klas.daftar[2]?.peringkat, 2);
    assert.equal(klas.daftar[3]?.peringkat, 4);

    const rBawah = await getBawah(req("/api/v1/bawah-ambang", { cookie: ks }));
    assert.equal(rBawah.status, 200);
    const bawah = (await rBawah.json()) as { baris: { siswaId: string }[] };
    assert.ok(bawah.baris.some((e) => e.siswaId === "uji-s-04"));

    const rNotif = await getNotif(req("/api/v1/notifikasi", { cookie: ks }));
    assert.equal(rNotif.status, 200);
    const notif = (await rNotif.json()) as { belumDibaca: number; total: number };
    assert.equal(notif.belumDibaca, 1);
    assert.equal(notif.total, 1);

    // Filter kelas memperbarui hitungan siswa, kelas, dan distribusi nilai secara konsisten
    const rKelas = await getRingkasan(req("/api/v1/ringkasan?kelas=uji-k-xa", { cookie: ks }));
    assert.equal(rKelas.status, 200);
    const ringKelas = (await rKelas.json()) as {
      isDataUji: boolean;
      filterKelasId: string | null;
      hitungan: { kelas: number; siswaAktif: number; siswaNonaktif: number };
      capaian: { distribusiNilai: { rentang: string; jumlah: number }[] };
    };
    assert.equal(ringKelas.isDataUji, true);
    assert.equal(ringKelas.filterKelasId, "uji-k-xa");
    assert.equal(ringKelas.hitungan.kelas, 1);
    assert.equal(ringKelas.hitungan.siswaAktif, 8);
    assert.equal(ringKelas.capaian.distribusiNilai.reduce((s, d) => s + d.jumlah, 0), 40);

    const { GET: getJadwal } = await import("../src/app/api/v1/jadwal/route");
    const rJadwal = await getJadwal(req("/api/v1/jadwal", { cookie: ks }));
    assert.equal(rJadwal.status, 200);
    const jdw = (await rJadwal.json()) as { isDataUji: boolean; item: unknown[] };
    assert.equal(jdw.isDataUji, true);
    assert.ok(jdw.item.length >= 9);
  });

  it("Kepala Sekolah tetap tidak boleh mengubah nilai atau ambang; ADMIN & SISWA tetap ditolak CR-003", async () => {
    const ks = sesi("KEPALA_SEKOLAH");
    const { POST: postNilai } = await import("../src/app/api/v1/nilai/route");
    const { POST: postAmbang } = await import("../src/app/api/v1/ambang/route");
    const { GET: getRingkasan } = await import("../src/app/api/v1/ringkasan/route");

    assert.equal(
      (
        await postNilai(
          req("/api/v1/nilai", {
            method: "POST",
            cookie: ks,
            origin: ORIGIN,
            body: JSON.stringify({ mapelId: "uji-m-mtk", kelasId: "uji-k-xa", status: "FINAL", entri: [{ siswaId: "uji-s-01", nilaiAkhir: 99 }] }),
          }),
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await postAmbang(
          req("/api/v1/ambang", {
            method: "POST",
            cookie: ks,
            origin: ORIGIN,
            body: JSON.stringify({ mapelId: "uji-m-mtk", nilai: 75, istilah: "KKTP", sumber: "Uji" }),
          }),
        )
      ).status,
      403,
    );
    assert.equal((await getRingkasan(req("/api/v1/ringkasan", { cookie: sesi("ADMIN_IT") }))).status, 200);
    assert.equal((await getRingkasan(req("/api/v1/ringkasan", { cookie: sesi("SISWA") }))).status, 403);
  });
});
