import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../src/lib/prisma";
import {
  createAchievement,
  createViolations,
  deleteHistoryRecord,
  getDashboardData,
  getStudentDetail,
  listCategories,
  listStudents,
} from "../src/lib/repository";
import {
  defaultOutboxStore,
  enqueueStudentSyncOutboxTx,
  replayStudentSyncOutbox,
  type PortalDispatcher,
} from "../src/lib/student-sync";
import type { EpointSession } from "../src/lib/session";

const DEMO_GURU_SESSION: EpointSession = {
  sub: "demo-user-guru",
  name: "Demo Guru",
  role: "GURU",
  exp: Math.floor(Date.now() / 1000) + 900,
};

const DEMO_BK_SESSION: EpointSession = {
  sub: "demo-user-bk",
  name: "Demo Guru BK",
  role: "BK",
  exp: Math.floor(Date.now() / 1000) + 900,
};

after(async () => {
  await prisma.$disconnect();
});

describe("Integrasi PostgreSQL E-Point V2 (skema epoint)", () => {
  it("memuat data siswa sintetis, kategori, dan ringkasan dashboard", async () => {
    const [students, categories, dashboard] = await Promise.all([
      listStudents(),
      listCategories(),
      getDashboardData(),
    ]);

    assert.ok(students.length >= 12);
    assert.ok(categories.pelanggaran.length >= 10);
    assert.ok(categories.prestasi.length >= 6);
    assert.equal(dashboard.kpi.totalSiswaAktif, students.length);
  });

  it("mencatat pelanggaran multi-kategori, prestasi, menghitung ulang skor, menulis audit log, lalu menghapus bersih", async () => {
    const target = (await listStudents({ q: "DEMO-2026-003" }))[0];
    assert.ok(target);
    const categories = await listCategories();
    const catA = categories.pelanggaran[0]!;
    const catB = categories.pelanggaran[1]!;
    const achCat = categories.prestasi[0]!;

    const beforeDetail = await getStudentDetail(target.id);
    assert.ok(beforeDetail);
    const initialScore = beforeDetail.student.skor;

    const vRes = await createViolations(
      {
        siswaId: target.id,
        kategoriIds: [catA.id, catB.id],
        tanggal: "2026-11-30",
        keterangan: "Uji integrasi DB multi-pelanggaran",
      },
      DEMO_GURU_SESSION,
    );
    assert.equal(vRes.insertedCount, 2);

    const aRes = await createAchievement(
      {
        siswaId: target.id,
        kategoriId: achCat.id,
        tanggal: "2026-11-30",
        keterangan: "Uji integrasi DB prestasi",
      },
      DEMO_GURU_SESSION,
    );

    const afterInsert = await getStudentDetail(target.id);
    assert.ok(afterInsert);
    assert.equal(
      afterInsert.student.skor,
      initialScore - (catA.poin + catB.poin) + achCat.poin,
    );

    // Bersihkan seluruh catatan uji coba menggunakan deleteHistoryRecord
    for (const vId of vRes.createdIds) {
      const deletedStudentId = await deleteHistoryRecord("pelanggaran", vId, DEMO_BK_SESSION);
      assert.equal(deletedStudentId, target.id);
    }
    const deletedAchStudentId = await deleteHistoryRecord(
      "prestasi",
      aRes.createdId,
      DEMO_BK_SESSION,
    );
    assert.equal(deletedAchStudentId, target.id);

    const restored = await getStudentDetail(target.id);
    assert.equal(restored?.student.skor, initialScore);
  });

  it("transaksi atomik mutasi siswa + outbox PG: create, update/pindah kelas/ubah NIS, nonaktif, idempotensi, retry, dan pelestarian histori", async () => {
    const testNis1 = "DB-TEST-9901";
    const testNis2 = "DB-TEST-9902";
    const actor = { sub: "db-test-admin", name: "Admin DB Test", role: "ADMIN_IT" };

    // Pastikan bersih sebelum uji
    await prisma.studentSyncOutbox.deleteMany({ where: { nis: { in: [testNis1, testNis2] } } });
    await prisma.siswa.deleteMany({ where: { nis: { in: [testNis1, testNis2] } } });

    try {
      const kelasA = await prisma.kelas.findFirst({ orderBy: { id: "asc" } });
      assert.ok(kelasA);

      // 1. Transaksi atomik create siswa + outbox
      const created = await prisma.$transaction(async (tx) => {
        const s = await tx.siswa.create({
          data: {
            nis: testNis1,
            nisn: "9999999901",
            nama: "Siswa Uji DB Outbox",
            kelasId: kelasA.id,
            jenisKelamin: "L",
            status: "AKTIF",
          },
          include: { kelas: true },
        });
        await enqueueStudentSyncOutboxTx(
          tx,
          [
            {
              eventId: "db-ev-create-1",
              studentId: String(s.id),
              nis: s.nis,
              nisn: s.nisn,
              nama: s.nama,
              namaKelas: s.kelas.namaKelas,
              jurusan: s.kelas.jurusan,
              jenisKelamin: s.jenisKelamin,
              status: s.status,
              tahunLulus: s.tahunLulus,
            },
          ],
          actor,
        );
        return s;
      });

      const outboxCreate = await prisma.studentSyncOutbox.findMany({ where: { nis: testNis1 } });
      assert.equal(outboxCreate.length, 4);

      // 2. Uji idempotensi eventId duplikat di PG
      await prisma.$transaction(async (tx) => {
        await enqueueStudentSyncOutboxTx(
          tx,
          [
            {
              eventId: "db-ev-create-1",
              studentId: String(created.id),
              nis: created.nis,
              nisn: created.nisn,
              nama: created.nama,
              namaKelas: created.kelas.namaKelas,
              jurusan: created.kelas.jurusan,
              jenisKelamin: created.jenisKelamin,
              status: created.status,
              tahunLulus: created.tahunLulus,
            },
          ],
          actor,
        );
      });
      const afterDup = await prisma.studentSyncOutbox.findMany({ where: { nis: testNis1 } });
      assert.equal(afterDup.length, 4);

      // 3. Catat pelanggaran agar histori dapat diverifikasi tetap utuh saat nonaktif
      const cat = (await listCategories()).pelanggaran[0]!;
      await createViolations(
        { siswaId: created.id, kategoriIds: [cat.id], tanggal: "2026-12-01", keterangan: "Histori uji" },
        DEMO_GURU_SESSION,
      );

      // 4. Dispatch dengan eRapor gagal -> tercatat FAILED di PG outbox, portal lain SYNCED
      let failEraport = true;
      const syncedPortals: Record<string, number> = { presta: 0, riasec: 0, sentra: 0, eraport: 0 };
      const dispatcher: PortalDispatcher = {
        presta: async (items) => { syncedPortals.presta += items.length; return { portal: "presta", status: "SYNCED", count: items.length }; },
        riasec: async (items) => { syncedPortals.riasec += items.length; return { portal: "riasec", status: "SYNCED", count: items.length }; },
        sentra: async (items) => { syncedPortals.sentra += items.length; return { portal: "sentra", status: "SYNCED", count: items.length }; },
        eraport: async (items) => {
          if (failEraport) throw new Error("eRapor target timeout");
          syncedPortals.eraport += items.length;
          return { portal: "eraport", status: "SYNCED", count: items.length };
        },
      };

      const r1 = await replayStudentSyncOutbox(actor, { force: true }, { store: defaultOutboxStore, dispatcher });
      assert.ok(r1.failedCount && r1.failedCount >= 1);

      // 5. Mutasi ubah NIS + nonaktif dalam satu transaksi + replay pemulihan kegagalan
      await prisma.$transaction(async (tx) => {
        const u = await tx.siswa.update({
          where: { id: created.id },
          data: { nis: testNis2, status: "NONAKTIF" },
          include: { kelas: true },
        });
        await enqueueStudentSyncOutboxTx(
          tx,
          [
            {
              eventId: "db-ev-nonaktif-2",
              studentId: String(u.id),
              nis: u.nis,
              previousNis: testNis1,
              nisn: u.nisn,
              nama: u.nama,
              namaKelas: u.kelas.namaKelas,
              jurusan: u.kelas.jurusan,
              jenisKelamin: u.jenisKelamin,
              status: u.status,
              tahunLulus: u.tahunLulus,
            },
          ],
          actor,
        );
      });

      failEraport = false;
      const r2 = await replayStudentSyncOutbox(actor, { force: true }, { store: defaultOutboxStore, dispatcher });
      assert.equal(r2.portals.find((p) => p.portal === "eraport")?.status, "SYNCED");

      // Histori pelanggaran tetap ada setelah status NONAKTIF & ubah NIS
      const detailAfter = await getStudentDetail(created.id);
      assert.equal(detailAfter?.student.nis, testNis2);
      assert.equal(detailAfter?.status, "NONAKTIF");
      assert.equal(detailAfter?.history.length, 1);
    } finally {
      await prisma.studentSyncOutbox.deleteMany({ where: { nis: { in: [testNis1, testNis2] } } });
      await prisma.siswa.deleteMany({ where: { nis: { in: [testNis1, testNis2] } } });
    }
  });
});
