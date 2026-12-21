/**
 * Uji fitur Addendum: Feedback dua arah, Notifikasi event-driven (dedup, tanpa duplikasi GET),
 * polling ETag/304, Leger nilai, dan Pratinjau/Unduh PDF draf (hanya status TERBIT).
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { pasangStore } from "../src/lib/store";
import { MemoryStore } from "../src/lib/store/memory";
import { createSessionCookieValue, SESSION_COOKIE_NAME } from "../src/lib/session";
import { dataDemo, PERIODE_DEMO } from "./fixtures/data-uji";

const ORIGIN = "http://localhost:3304";
process.env.APP_ORIGIN = ORIGIN;

let store: MemoryStore;
beforeEach(() => {
  const data = dataDemo();
  // Set satu kelas (k-xa) ke DISETUJUI dan semua nilai k-xa FINAL agar bisa diuji terbit & cetak PDF
  data.nilai = (data.nilai ?? []).map((n) =>
    n.periodeId === PERIODE_DEMO && n.siswaId.startsWith("s-k-xa-")
      ? { ...n, nilaiAkhir: n.nilaiAkhir ?? 82, status: "FINAL" }
      : n,
  );
  data.raporKelas = [{ periodeId: PERIODE_DEMO, kelasId: "k-xa", status: "DISETUJUI", diperbaruiPada: new Date().toISOString() }];
  store = new MemoryStore(data);
  pasangStore(store);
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

const sesi = (peran: string, extra: Record<string, string> = {}) =>
  `${SESSION_COOKIE_NAME}=${createSessionCookieValue({ sub: `sub-${peran}-${extra.nip ?? extra.nis ?? "x"}`, nama: `Uji ${peran}`, peran: peran as never, ...extra })}`;

describe("Feedback dua arah Guru/Wali <-> Kepala Sekolah", () => {
  it("Kepala Sekolah diizinkan monitoring feedback tanpa CR-003 penuh; Admin tetap ditolak ringkasan sebelum CR-003", async () => {
    const { GET } = await import("../src/app/api/v1/feedback/route");
    const { GET: getRingkasan } = await import("../src/app/api/v1/ringkasan/route");
    const r = await GET(req("/api/v1/feedback", { cookie: sesi("KEPALA_SEKOLAH") }));
    assert.equal(r.status, 200);
    const adminRes = await getRingkasan(req("/api/v1/ringkasan", { cookie: sesi("ADMIN") }));
    assert.equal(adminRes.status, 403);
  });

  it("Guru dapat mengirim feedback; BK dan Siswa ditolak; Guru lain tidak melihat utas luar cakupan", async () => {
    const { GET, POST } = await import("../src/app/api/v1/feedback/route");
    const { PATCH } = await import("../src/app/api/v1/feedback/[id]/route");

    const guru1 = sesi("GURU", { nip: "demo.guru1" });
    const guru2 = sesi("GURU", { nip: "demo.guru2" });

    assert.equal((await GET(req("/api/v1/feedback", { cookie: sesi("BK", { nip: "demo.guru4" }) }))).status, 403);
    assert.equal((await GET(req("/api/v1/feedback", { cookie: sesi("SISWA", { nis: "demo.xa01" }) }))).status, 403);

    const createRes = await POST(
      req("/api/v1/feedback", {
        method: "POST",
        cookie: guru1,
        origin: ORIGIN,
        body: JSON.stringify({
          kategori: "PROSES_RAPOR",
          subjek: "Konfirmasi batas waktu rapor",
          isi: "Mohon arahan terkait pengajuan rapor kelas X Demo A.",
          kelasId: "k-xa",
        }),
      }),
    );
    assert.equal(createRes.status, 201);
    const { feedback } = (await createRes.json()) as { feedback: { id: string } };

    // Guru 2 tidak boleh melihat atau membalas utas Guru 1 (kelas k-xa bukan wali guru2)
    const listGuru2 = await GET(req("/api/v1/feedback", { cookie: guru2 }));
    assert.equal(listGuru2.status, 200);
    const j2 = (await listGuru2.json()) as { utas: unknown[] };
    assert.equal(j2.utas.length, 0);

    const patchGuru2 = await PATCH(
      req(`/api/v1/feedback/${feedback.id}`, {
        method: "PATCH",
        cookie: guru2,
        origin: ORIGIN,
        body: JSON.stringify({ isi: "Coba akses" }),
      }),
      { params: Promise.resolve({ id: feedback.id }) },
    );
    assert.equal(patchGuru2.status, 404);

    // Kepala Sekolah dapat membaca, membalas, dan menutup tanpa perlu ERAPORT_CR003_DISETUJUI=1
    const kepsek = sesi("KEPALA_SEKOLAH");
    const listKs = await GET(req("/api/v1/feedback", { cookie: kepsek }));
    assert.equal(listKs.status, 200);
    const jKs = (await listKs.json()) as { utas: { id: string }[] };
    assert.equal(jKs.utas.length, 1);

    const balasKs = await PATCH(
      req(`/api/v1/feedback/${feedback.id}`, {
        method: "PATCH",
        cookie: kepsek,
        origin: ORIGIN,
        body: JSON.stringify({ isi: "Silakan diajukan hari Jumat.", status: "SELESAI" }),
      }),
      { params: Promise.resolve({ id: feedback.id }) },
    );
    assert.equal(balasKs.status, 200);
    const jAfter = (await (await GET(req("/api/v1/feedback", { cookie: guru1 }))).json()) as {
      utas: { status: string; balasan: unknown[]; riwayat: unknown[] }[];
    };
    assert.equal(jAfter.utas[0]?.status, "SELESAI");
    assert.equal(jAfter.utas[0]?.balasan.length, 2);
    assert.equal(jAfter.utas[0]?.riwayat.length, 2);
  });
});

describe("Notifikasi event-driven & tanpa duplikasi pada reload dashboard", () => {
  it("dibuat sekali per kejadian, tidak duplikat saat GET diulang, dan bisa ditandai dibaca milik sendiri saja", async () => {
    process.env.ERAPORT_CR003_DISETUJUI = "1";
    const { POST: postFb } = await import("../src/app/api/v1/feedback/route");
    const { GET: getRingkasan } = await import("../src/app/api/v1/ringkasan/route");
    const { GET: getNotif, POST: postNotif } = await import("../src/app/api/v1/notifikasi/route");

    const guru1 = sesi("GURU", { nip: "demo.guru1" });
    const kepsek = sesi("KEPALA_SEKOLAH");

    const cr = await postFb(
      req("/api/v1/feedback", {
        method: "POST",
        cookie: guru1,
        origin: ORIGIN,
        body: JSON.stringify({ kategori: "PERTANYAAN", subjek: "Tanya jadwal", isi: "Apakah jadwal pembagian rapor sudah pasti?" }),
      }),
    );
    assert.equal(cr.status, 201);

    // Panggil dashboard & notifikasi berulang kali -> tidak boleh menambah notifikasi baru
    await getRingkasan(req("/api/v1/ringkasan", { cookie: kepsek }));
    await getRingkasan(req("/api/v1/ringkasan", { cookie: kepsek }));
    const n1 = await getNotif(req("/api/v1/notifikasi", { cookie: kepsek }));
    const j1 = (await n1.json()) as { belumDibaca: number; total: number; item: { id: string }[] };
    assert.equal(j1.total, 1);
    assert.equal(j1.belumDibaca, 1);

    // ETag/304 saat belum ada perubahan
    const etag1 = n1.headers.get("etag")!;
    assert.ok(etag1);
    const n304 = await getNotif(req("/api/v1/notifikasi", { cookie: kepsek, headers: { "if-none-match": etag1 } }));
    assert.equal(n304.status, 304);

    // Guru1 tidak bisa melihat atau menandai notifikasi milik Kepala Sekolah
    const gNotif = (await (await getNotif(req("/api/v1/notifikasi", { cookie: guru1 }))).json()) as { total: number };
    assert.equal(gNotif.total, 0);
    const gMark = await postNotif(
      req("/api/v1/notifikasi", { method: "POST", cookie: guru1, origin: ORIGIN, body: JSON.stringify({ ids: [j1.item[0]!.id] }) }),
    );
    assert.equal(((await gMark.json()) as { ditandai: number }).ditandai, 0);

    // Kepala Sekolah menandai dibaca -> belumDibaca = 0
    const kMark = await postNotif(
      req("/api/v1/notifikasi", { method: "POST", cookie: kepsek, origin: ORIGIN, body: JSON.stringify({ ids: [j1.item[0]!.id] }) }),
    );
    assert.equal(((await kMark.json()) as { ditandai: number }).ditandai, 1);
    const n2 = await getNotif(req("/api/v1/notifikasi", { cookie: kepsek }));
    const j2 = (await n2.json()) as { belumDibaca: number };
    assert.equal(j2.belumDibaca, 0);
  });
});

describe("Realtime ETag/304 pada ringkasan dan rapor", () => {
  it("mengembalikan 304 bila tidak berubah dan 200 ETag baru setelah mutasi", async () => {
    const { GET: getRingkasan } = await import("../src/app/api/v1/ringkasan/route");
    const { GET: getRapor, POST: postRapor } = await import("../src/app/api/v1/rapor/route");
    const guru1 = sesi("GURU", { nip: "demo.guru1" });

    const r1 = await getRingkasan(req("/api/v1/ringkasan", { cookie: guru1 }));
    assert.equal(r1.status, 200);
    const tag1 = r1.headers.get("etag")!;
    assert.equal((await getRingkasan(req("/api/v1/ringkasan", { cookie: guru1, headers: { "if-none-match": tag1 } }))).status, 304);

    const rp1 = await getRapor(req("/api/v1/rapor", { cookie: guru1 }));
    const rtag1 = rp1.headers.get("etag")!;
    assert.equal((await getRapor(req("/api/v1/rapor", { cookie: guru1, headers: { "if-none-match": rtag1 } }))).status, 304);

    // Wali menerbitkan rapor k-xa (status awal DISETUJUI)
    const pub = await postRapor(
      req("/api/v1/rapor", { method: "POST", cookie: guru1, origin: ORIGIN, body: JSON.stringify({ kelasId: "k-xa", aksi: "TERBITKAN" }) }),
    );
    assert.equal(pub.status, 200);

    const r2 = await getRingkasan(req("/api/v1/ringkasan", { cookie: guru1, headers: { "if-none-match": tag1 } }));
    assert.equal(r2.status, 200);
    assert.notEqual(r2.headers.get("etag"), tag1);
  });
});

describe("Leger nilai & Cetak PDF draf (hanya status TERBIT)", () => {
  it("menolak siswa di /api/v1/leger, membatasi wali kelas, menolak PDF sebelum TERBIT, dan mengirim PDF valid setelah TERBIT", async () => {
    process.env.ERAPORT_CR003_DISETUJUI = "1";
    const { GET: getLeger } = await import("../src/app/api/v1/leger/route");
    const { GET: getCetak } = await import("../src/app/api/v1/rapor/cetak/route");
    const { POST: postRapor } = await import("../src/app/api/v1/rapor/route");

    const guru1 = sesi("GURU", { nip: "demo.guru1" }); // wali k-xa
    const siswaA = sesi("SISWA", { nis: "demo.xa01" });
    const siswaB = sesi("SISWA", { nis: "demo.xb01" });

    assert.equal((await getLeger(req("/api/v1/leger", { cookie: siswaA }))).status, 403);
    const legRes = await getLeger(req("/api/v1/leger?kelas=k-xb", { cookie: guru1 }));
    assert.equal(legRes.status, 200);
    const legJson = (await legRes.json()) as { kelas: { id: string }; barisSiswa: unknown[] };
    // Wali k-xa otomatis dibatasi ke kelas binaannya sendiri
    assert.equal(legJson.kelas.id, "k-xa");
    assert.ok(legJson.barisSiswa.length > 0);

    // Sebelum TERBIT -> 409
    const belumTerbit = await getCetak(req("/api/v1/rapor/cetak?siswaId=s-k-xa-01&format=pdf", { cookie: guru1 }));
    assert.equal(belumTerbit.status, 409);

    // Wali menerbitkan k-xa -> PDF dapat diunduh
    const pub = await postRapor(
      req("/api/v1/rapor", { method: "POST", cookie: guru1, origin: ORIGIN, body: JSON.stringify({ kelasId: "k-xa", aksi: "TERBITKAN" }) }),
    );
    assert.equal(pub.status, 200);

    // Notifikasi terbit dibuat untuk setiap siswa aktif kelas k-xa
    const notifRes = await (await import("../src/app/api/v1/notifikasi/route")).GET(req("/api/v1/notifikasi", { cookie: siswaA }));
    const notifJson = (await notifRes.json()) as { belumDibaca: number };
    assert.equal(notifJson.belumDibaca, 1);

    // Siswa B (kelas berbeda) tidak bisa mengunduh rapor Siswa A
    assert.equal((await getCetak(req("/api/v1/rapor/cetak?siswaId=s-k-xa-01&format=pdf", { cookie: siswaB }))).status, 409);

    // Siswa A mengunduh rapor miliknya sendiri -> %PDF-1.4 valid
    const pdfRes = await getCetak(req("/api/v1/rapor/cetak?format=pdf", { cookie: siswaA }));
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.headers.get("content-type"), "application/pdf");
    const pdfBytes = new Uint8Array(await pdfRes.arrayBuffer());
    const header = Buffer.from(pdfBytes.slice(0, 8)).toString("ascii");
    assert.equal(header, "%PDF-1.4");
  });
});
