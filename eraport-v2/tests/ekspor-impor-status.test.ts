/**
 * Uji fitur:
 * 1. RBAC ubah status siswa Aktif/Nonaktif (KEPALA_SEKOLAH, ADMIN_IT, GURU vs BK/SISWA)
 * 2. Template & Impor Massal Siswa (XLSX + CSV, preview & commit)
 * 3. Export PowerPoint (.pptx) untuk semua peran (KEPALA_SEKOLAH, ADMIN_IT, GURU, BK, SISWA)
 * 4. Template & Impor Jadwal (XLSX + CSV) serta Export Leger (XLSX + CSV)
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import ExcelJS from "exceljs";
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
  data.nilai = (data.nilai ?? []).map((n) =>
    n.periodeId === PERIODE_DEMO && n.siswaId.startsWith("s-k-xa-")
      ? { ...n, nilaiAkhir: n.nilaiAkhir ?? 85, status: "FINAL" }
      : n,
  );
  data.raporKelas = [{ periodeId: PERIODE_DEMO, kelasId: "k-xa", status: "TERBIT", diperbaruiPada: new Date().toISOString() }];
  store = new MemoryStore(data);
  pasangStore(store);
  process.env.ERAPORT_CR003_DISETUJUI = "1";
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
  `${SESSION_COOKIE_NAME}=${createSessionCookieValue({
    sub: `sub-${peran}-${extra.nip ?? extra.nis ?? "x"}`,
    nama: `Uji ${peran}`,
    peran: peran as never,
    ...extra,
  })}`;

describe("Task 1: RBAC ubah status siswa Aktif/Nonaktif", () => {
  it("KEPALA_SEKOLAH, ADMIN_IT, dan GURU boleh menonaktifkan & mengaktifkan siswa; BK dan SISWA ditolak", async () => {
    const { PATCH: patchKelas } = await import("../src/app/api/v1/kelas/[id]/route");
    const { PATCH: patchSiswa } = await import("../src/app/api/v1/siswa/[id]/status/route");

    const ks = sesi("KEPALA_SEKOLAH");
    const guru1 = sesi("GURU", { nip: "demo.guru1" });
    const bk = sesi("BK", { nip: "demo.guru4" });
    const siswaA = sesi("SISWA", { nis: "demo.xa01" });

    // BK dan SISWA ditolak 403
    assert.equal(
      (
        await patchKelas(
          req("/api/v1/kelas/k-xa", {
            method: "PATCH",
            cookie: bk,
            origin: ORIGIN,
            body: JSON.stringify({ aksi: "ubah_status_siswa", siswaId: "s-k-xa-01", status: "NONAKTIF" }),
          }),
          { params: Promise.resolve({ id: "k-xa" }) },
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await patchSiswa(
          req("/api/v1/siswa/s-k-xa-01/status", {
            method: "PATCH",
            cookie: siswaA,
            origin: ORIGIN,
            body: JSON.stringify({ status: "NONAKTIF" }),
          }),
          { params: Promise.resolve({ id: "s-k-xa-01" }) },
        )
      ).status,
      403,
    );

    // Kepala Sekolah menonaktifkan via PATCH /api/v1/kelas/[id]
    const rNon = await patchKelas(
      req("/api/v1/kelas/k-xa", {
        method: "PATCH",
        cookie: ks,
        origin: ORIGIN,
        body: JSON.stringify({ aksi: "ubah_status_siswa", siswaId: "s-k-xa-01", status: "NONAKTIF" }),
      }),
      { params: Promise.resolve({ id: "k-xa" }) },
    );
    assert.equal(rNon.status, 200);
    const jNon = (await rNon.json()) as { siswa: { status: string } };
    assert.equal(jNon.siswa.status, "NONAKTIF");

    // Guru mengaktifkan kembali via PATCH /api/v1/siswa/[id]/status
    const rAktif = await patchSiswa(
      req("/api/v1/siswa/s-k-xa-01/status", {
        method: "PATCH",
        cookie: guru1,
        origin: ORIGIN,
        body: JSON.stringify({ status: "AKTIF" }),
      }),
      { params: Promise.resolve({ id: "s-k-xa-01" }) },
    );
    assert.equal(rAktif.status, 200);
    const jAktif = (await rAktif.json()) as { siswa: { status: string } };
    assert.equal(jAktif.siswa.status, "AKTIF");
  });
});

describe("Task 2: Template & Impor Massal Siswa (XLSX + CSV)", () => {
  it("mengunduh template XLSX dan CSV lalu preview & commit impor XLSX dengan preservasi NIS string", async () => {
    const { GET: getTemplate } = await import("../src/app/api/v1/siswa/template/route");
    const { POST: postImpor } = await import("../src/app/api/v1/siswa/impor/route");

    const ks = sesi("KEPALA_SEKOLAH");

    const tplXlsx = await getTemplate(req("/api/v1/siswa/template?format=xlsx", { cookie: ks }));
    assert.equal(tplXlsx.status, 200);
    assert.ok(tplXlsx.headers.get("content-type")?.includes("spreadsheetml.sheet"));
    const wbCheck = new ExcelJS.Workbook();
    await wbCheck.xlsx.load(Buffer.from(await tplXlsx.arrayBuffer()) as unknown as Parameters<typeof wbCheck.xlsx.load>[0]);
    assert.ok(wbCheck.getWorksheet("Data_Siswa"));
    assert.ok(wbCheck.getWorksheet("Panduan"));

    const tplCsv = await getTemplate(req("/api/v1/siswa/template?format=csv", { cookie: ks }));
    assert.equal(tplCsv.status, 200);
    assert.ok((await tplCsv.text()).includes("NIS,Nama Lengkap,Kelas,Jurusan,Status"));

    // Buat file XLSX dengan NIS berawalan nol & baris galat
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Data_Siswa");
    ws.addRow(["NIS", "Nama Lengkap", "Kelas", "Jurusan", "Status"]);
    ws.addRow(["0026001", "Nadia Putri", "X Demo A", "Program Demo 1", "AKTIF"]);
    ws.addRow(["0026002", "Raka Pratama", "X TJKT Baru", "TJKT", "NONAKTIF"]);
    ws.addRow(["", "Baris Tanpa NIS", "X Demo A", "Program Demo 1", "AKTIF"]);
    const xlsxBytes = new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer);

    const fdPrev = new FormData();
    fdPrev.append("file", new File([xlsxBytes], "siswa.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    fdPrev.append("mode", "preview");

    const rPrev = await postImpor(req("/api/v1/siswa/impor", { method: "POST", cookie: ks, origin: ORIGIN, body: fdPrev }));
    assert.equal(rPrev.status, 200);
    const jPrev = (await rPrev.json()) as { ringkasan: { total: number; valid: number; baru: number; galat: number; kelasBaru: number } };
    assert.equal(jPrev.ringkasan.total, 3);
    assert.equal(jPrev.ringkasan.valid, 2);
    assert.equal(jPrev.ringkasan.baru, 2);
    assert.equal(jPrev.ringkasan.galat, 1);
    assert.equal(jPrev.ringkasan.kelasBaru, 1);

    const fdCommit = new FormData();
    fdCommit.append("file", new File([xlsxBytes], "siswa.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    fdCommit.append("mode", "commit");

    const rCommit = await postImpor(req("/api/v1/siswa/impor", { method: "POST", cookie: ks, origin: ORIGIN, body: fdCommit }));
    assert.equal(rCommit.status, 201);

    const nadia = await store.siswaByNis("0026001");
    assert.ok(nadia);
    assert.equal(nadia.nis, "0026001");
    assert.equal(nadia.status, "AKTIF");

    const raka = await store.siswaByNis("0026002");
    assert.ok(raka);
    assert.equal(raka.status, "NONAKTIF");
  });
});

describe("Task 3: Export PowerPoint (.pptx) untuk semua peran", () => {
  it("menghasilkan PPTX valid (header PK) untuk KEPALA_SEKOLAH, ADMIN_IT, GURU, BK, dan SISWA", async () => {
    const { GET: getRingkasanPptx } = await import("../src/app/api/v1/ringkasan/export-pptx/route");
    const { GET: getSayaPptx } = await import("../src/app/api/v1/saya/export-pptx/route");

    const kasusStaff = [
      sesi("KEPALA_SEKOLAH"),
      sesi("ADMIN_IT"),
      sesi("GURU", { nip: "demo.guru1" }),
      sesi("BK", { nip: "demo.guru4" }),
    ];

    for (const cookie of kasusStaff) {
      const res = await getRingkasanPptx(req(`/api/v1/ringkasan/export-pptx?periodeId=${PERIODE_DEMO}`, { cookie }));
      assert.equal(res.status, 200);
      assert.ok(res.headers.get("content-type")?.includes("presentationml.presentation"));
      const bytes = new Uint8Array(await res.arrayBuffer());
      assert.ok(bytes.length > 2000);
      assert.equal(bytes[0], 0x50); // 'P'
      assert.equal(bytes[1], 0x4b); // 'K'
    }

    // Siswa ditolak di ringkasan/export-pptx dan diizinkan di saya/export-pptx
    const siswaA = sesi("SISWA", { nis: "demo.xa01" });
    assert.equal((await getRingkasanPptx(req("/api/v1/ringkasan/export-pptx", { cookie: siswaA }))).status, 403);

    const resSiswa = await getSayaPptx(req(`/api/v1/saya/export-pptx?periodeId=${PERIODE_DEMO}`, { cookie: siswaA }));
    assert.equal(resSiswa.status, 200);
    assert.ok(resSiswa.headers.get("content-type")?.includes("presentationml.presentation"));
    const bytesSiswa = new Uint8Array(await resSiswa.arrayBuffer());
    assert.ok(bytesSiswa.length > 2000);
    assert.equal(bytesSiswa[0], 0x50);
    assert.equal(bytesSiswa[1], 0x4b);
  });
});

describe("Task 4: Jadwal XLSX/CSV & Leger Export XLSX/CSV", () => {
  it("mengunduh template jadwal & mengimpor file .xlsx jadwal, serta mengekspor leger .xlsx & .csv", async () => {
    const { GET: getTplJadwal } = await import("../src/app/api/v1/jadwal/template/route");
    const { POST: postImporJadwal } = await import("../src/app/api/v1/jadwal/impor/route");
    const { GET: getLegerExport } = await import("../src/app/api/v1/leger/export/route");

    const guru1 = sesi("GURU", { nip: "demo.guru1" });

    // Unduh template jadwal XLSX lalu unggah langsung ke impor jadwal
    const tpl = await getTplJadwal(req("/api/v1/jadwal/template?format=xlsx", { cookie: guru1 }));
    assert.equal(tpl.status, 200);
    const tplBytes = new Uint8Array(await tpl.arrayBuffer());

    const fd = new FormData();
    fd.append("file", new File([tplBytes], "jadwal.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const imp1 = await postImporJadwal(req("/api/v1/jadwal/impor", { method: "POST", cookie: guru1, origin: ORIGIN, body: fd }));
    assert.equal(imp1.status, 201);
    const j1 = (await imp1.json()) as { tersimpan: number; diperbarui: number };
    assert.equal(j1.tersimpan, 3);
    assert.equal(j1.diperbarui, 0);

    // Unggah ulang file yang sama -> upsert memperbarui bukan duplikasi
    const fd2 = new FormData();
    fd2.append("file", new File([tplBytes], "jadwal.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const imp2 = await postImporJadwal(req("/api/v1/jadwal/impor", { method: "POST", cookie: guru1, origin: ORIGIN, body: fd2 }));
    assert.equal(imp2.status, 201);
    const j2 = (await imp2.json()) as { tersimpan: number; diperbarui: number };
    assert.equal(j2.tersimpan, 0);
    assert.equal(j2.diperbarui, 3);

    // Leger Export XLSX & CSV
    const legXlsx = await getLegerExport(req(`/api/v1/leger/export?format=xlsx&periodeId=${PERIODE_DEMO}&kelasId=k-xa`, { cookie: guru1 }));
    assert.equal(legXlsx.status, 200);
    assert.ok(legXlsx.headers.get("content-type")?.includes("spreadsheetml.sheet"));
    const wbLeg = new ExcelJS.Workbook();
    await wbLeg.xlsx.load(Buffer.from(await legXlsx.arrayBuffer()) as unknown as Parameters<typeof wbLeg.xlsx.load>[0]);
    const wsLeg = wbLeg.getWorksheet("Leger_Nilai");
    assert.ok(wsLeg);
    assert.ok(wsLeg.rowCount >= 6);

    const legCsv = await getLegerExport(req(`/api/v1/leger/export?format=csv&periodeId=${PERIODE_DEMO}&kelasId=k-xa`, { cookie: guru1 }));
    assert.equal(legCsv.status, 200);
    const csvText = await legCsv.text();
    assert.ok(csvText.includes("NIS,Nama Siswa"));
  });
});
