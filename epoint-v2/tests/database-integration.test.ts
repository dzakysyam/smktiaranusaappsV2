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
});
