import test from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import {
  StudentMemoryStore,
  createStudent,
  deleteStudent,
  importStudents,
  parseCsvRows,
  parseExcelRows,
  promoteCohort,
  searchStudents,
  updateStudent,
} from "../src/lib/students";
import type { Actor } from "../src/lib/workflow";

const staff: Actor = { subject: "staff-1", role: "tu_staff" };
const head: Actor = { subject: "head-1", role: "tu_head" };
const principal: Actor = { subject: "kepsek-1", role: "principal" };

test("Data murid: CRUD, soft status KELUAR/PINDAH wajib alasan, dan tolak hapus jika punya transaksi", async () => {
  const db = new StudentMemoryStore();

  // Principal hanya baca: mutasi ditolak 403
  await assert.rejects(
    createStudent(db, principal, {
      nis: "20260001",
      nama: "Murid Demo Satu",
      jenisKelamin: "L",
      angkatan: 2026,
      jurusan: "TJKT",
      tingkat: 10,
      rombel: "X TJKT 1",
    }),
    (e: { status?: number }) => e.status === 403,
  );

  const s1 = await createStudent(db, staff, {
    nis: "20260001",
    nama: "Murid Demo Satu",
    jenisKelamin: "L",
    angkatan: 2026,
    jurusan: "TJKT",
    tingkat: 10,
    rombel: "X TJKT 1",
  });
  assert.equal(s1.status, "AKTIF");

  // NIS ganda ditolak 409
  await assert.rejects(
    createStudent(db, staff, {
      nis: "20260001",
      nama: "Duplikat",
      jenisKelamin: "P",
      angkatan: 2026,
      jurusan: "MPLB",
      tingkat: 10,
      rombel: "X MPLB 1",
    }),
    (e: { status?: number }) => e.status === 409,
  );

  // Pencarian cepat NIS & nama
  const found = await searchStudents(db, principal, { q: "demo satu" });
  assert.equal(found.length, 1);
  assert.equal(found[0].nis, "20260001");

  // Ubah ke PINDAH tanpa alasan ditolak 400
  await assert.rejects(
    updateStudent(db, staff, s1.id, { status: "PINDAH" }),
    (e: { status?: number }) => e.status === 400,
  );

  const moved = await updateStudent(db, staff, s1.id, {
    status: "PINDAH",
    statusReason: "Pindah domisili",
  });
  assert.equal(moved.status, "PINDAH");

  // Principal boleh mengatur aktif/nonaktif (reaktivasi dan nonaktifkan kembali)
  const reactivated = await updateStudent(db, principal, s1.id, {
    status: "AKTIF",
    statusReason: null,
  });
  assert.equal(reactivated.status, "AKTIF");
  assert.equal(reactivated.statusDate, null);

  const deactivatedByPrincipal = await updateStudent(db, principal, s1.id, {
    status: "PINDAH",
    statusReason: "Dikonfirmasi pindah oleh Kepala Sekolah",
  });
  assert.equal(deactivatedByPrincipal.status, "PINDAH");

  // Murid dengan transaksi ditolak saat dihapus (409)
  db.studentsWithTx.add(s1.id);
  await assert.rejects(
    deleteStudent(db, staff, s1.id),
    (e: { status?: number }) => e.status === 409,
  );

  // Murid tanpa transaksi boleh soft-delete
  const s2 = await createStudent(db, staff, {
    nis: "20260002",
    nama: "Murid Demo Dua",
    jenisKelamin: "P",
    angkatan: 2026,
    jurusan: "MPLB",
    tingkat: 10,
    rombel: "X MPLB 1",
  });
  await deleteStudent(db, staff, s2.id);
  const after = await searchStudents(db, staff, { q: "20260002" });
  assert.equal(after.length, 0);
});

test("Impor massal CSV & Excel: validasi NIS dobel, jurusan TJKT/MPLB, tingkat 10-12", async () => {
  const db = new StudentMemoryStore();
  await createStudent(db, staff, {
    nis: "20260010",
    nama: "Existing Demo",
    jenisKelamin: "L",
    angkatan: 2026,
    jurusan: "TJKT",
    tingkat: 10,
    rombel: "X TJKT 1",
  });

  const csv = [
    "nis,nama,jenisKelamin,angkatan,jurusan,tingkat,rombel",
    "20260011,Budi Demo,L,2026,TJKT,10,X TJKT 1",
    "20260010,Duplikat DB,P,2026,MPLB,10,X MPLB 1",
    "20260011,Duplikat File,L,2026,TJKT,10,X TJKT 1",
    "20260012,Jurusan Salah,P,2026,AKUNTANSI,10,X AKL 1",
    "20260013,Tingkat Salah,L,2026,MPLB,13,XIII MPLB",
  ].join("\n");

  const parsedCsv = parseCsvRows(csv);
  const preview = await importStudents(db, staff, parsedCsv, "preview");
  assert.equal(preview.validRows.length, 1);
  assert.equal(preview.errors.length, 4);

  const committed = await importStudents(db, staff, parsedCsv, "commit");
  assert.equal(committed.insertedCount, 1);

  // Tes Excel (.xlsx) via ExcelJS
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Murid");
  ws.addRow(["nis", "nama", "jenisKelamin", "angkatan", "jurusan", "tingkat", "rombel"]);
  ws.addRow(["20260014", "Sari Demo", "P", 2026, "MPLB", 11, "XI MPLB 1"]);
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  const xlRows = await parseExcelRows(buf);
  const xlCommit = await importStudents(db, staff, xlRows, "commit");
  assert.equal(xlCommit.insertedCount, 1);
  assert.equal((await searchStudents(db, staff, { q: "Sari" })).length, 1);
});

test("Kenaikan kelas: khusus Kepala TU, 10->11, 11->12, 12->LULUS, transaksi utuh", async () => {
  const db = new StudentMemoryStore();
  await createStudent(db, staff, {
    nis: "20260101",
    nama: "Kelas 10 Demo",
    jenisKelamin: "L",
    angkatan: 2026,
    jurusan: "TJKT",
    tingkat: 10,
    rombel: "X TJKT 1",
  });
  await createStudent(db, staff, {
    nis: "20240101",
    nama: "Kelas 12 Demo",
    jenisKelamin: "P",
    angkatan: 2024,
    jurusan: "MPLB",
    tingkat: 12,
    rombel: "XII MPLB 1",
  });

  // Staff TU ditolak 403 saat kenaikan kelas
  await assert.rejects(
    promoteCohort(db, staff, { angkatan: 2026, mode: "commit" }),
    (e: { status?: number }) => e.status === 403,
  );

  const preview10 = await promoteCohort(db, head, { angkatan: 2026, mode: "preview" });
  assert.equal(preview10.affectedCount, 1);
  assert.equal(preview10.summary.toTingkat11, 1);

  await promoteCohort(db, head, { angkatan: 2026, mode: "commit" });
  const promoted10 = (await searchStudents(db, head, { q: "20260101" }))[0];
  assert.equal(promoted10.tingkat, 11);
  assert.equal(promoted10.status, "AKTIF");

  await promoteCohort(db, head, { angkatan: 2024, mode: "commit" });
  const graduated = (await searchStudents(db, head, { q: "20240101" }))[0];
  assert.equal(graduated.status, "LULUS");
});

test("DELETE /api/students/[id] menolak 409 bila murid punya tagihan atau pembayaran, dan berhasil bila belum punya transaksi", async () => {
  const { randomBytes, randomUUID } = await import("node:crypto");
  const { NextRequest } = await import("next/server");
  const { seal } = await import("../src/lib/auth");
  const { prisma } = await import("../src/lib/prisma");
  const { DELETE: deleteStudentRoute } = await import("../src/app/api/students/[id]/route");

  const prevKey = process.env.SESSION_KEY;
  process.env.SESSION_KEY = randomBytes(32).toString("hex");

  const withTxNis = `UJI-DEL-TX-${randomUUID().slice(0, 6)}`;
  const cleanNis = `UJI-DEL-OK-${randomUUID().slice(0, 6)}`;
  let withTxId = "";
  let cleanId = "";
  let chargeId = "";
  let paymentId = "";

  try {
    const sTx = await prisma.student.create({
      data: {
        nis: withTxNis,
        nama: "Murid Uji Transaksi",
        jenisKelamin: "L",
        angkatan: 2026,
        jurusan: "TJKT",
        tingkat: 10,
        rombel: "X TJKT 1",
        studentRef: withTxNis,
        createdBy: "test-delete-guard",
        updatedBy: "test-delete-guard",
      },
    });
    withTxId = sTx.id;

    const ch = await prisma.studentCharge.create({
      data: {
        studentRef: withTxNis,
        studentId: withTxId,
        kind: "SPP",
        jenis: "SPP",
        period: "2026-07",
        tahunAjaran: "2026/2027",
        tingkatSaatTerbit: 10,
        amount: 250_000,
        nominalTerbit: 250_000,
        createdBy: "test-delete-guard",
      },
    });
    chargeId = ch.id;

    const pay = await prisma.studentPayment.create({
      data: {
        chargeId,
        studentId: withTxId,
        amount: 100_000,
        reference: `UJI-PAY-${randomUUID().slice(0, 8)}`,
        receiptNo: `UJI/2026/${randomUUID().slice(0, 6)}`,
        metode: "TUNAI",
        recordedBy: "test-delete-guard",
        status: "DITERIMA",
      },
    });
    paymentId = pay.id;

    const sClean = await prisma.student.create({
      data: {
        nis: cleanNis,
        nama: "Murid Uji Bersih",
        jenisKelamin: "P",
        angkatan: 2026,
        jurusan: "MPLB",
        tingkat: 10,
        rombel: "X MPLB 1",
        studentRef: cleanNis,
        createdBy: "test-delete-guard",
        updatedBy: "test-delete-guard",
      },
    });
    cleanId = sClean.id;

    const makeDeleteReq = (id: string) => {
      const req = new NextRequest(`http://localhost:3100/api/students/${id}`, {
        method: "DELETE",
        headers: { origin: "http://localhost:3100" },
      });
      req.cookies.set(
        "tu_session",
        seal({ actor: { subject: "humanis:nip:9000000000000005", role: "tu_staff" }, expires: Date.now() + 60_000 }),
      );
      return req;
    };

    const denied = await deleteStudentRoute(makeDeleteReq(withTxId), { params: Promise.resolve({ id: withTxId }) });
    assert.equal(denied.status, 409);

    const allowed = await deleteStudentRoute(makeDeleteReq(cleanId), { params: Promise.resolve({ id: cleanId }) });
    assert.equal(allowed.status, 200);
  } finally {
    if (paymentId) await prisma.studentPayment.deleteMany({ where: { id: paymentId } });
    if (chargeId) await prisma.studentCharge.deleteMany({ where: { id: chargeId } });
    if (withTxId) await prisma.student.deleteMany({ where: { id: withTxId } });
    if (cleanId) await prisma.student.deleteMany({ where: { id: cleanId } });
    await prisma.financeAudit.deleteMany({ where: { targetId: { in: [withTxId, cleanId].filter(Boolean) } } });
    if (prevKey === undefined) delete process.env.SESSION_KEY;
    else process.env.SESSION_KEY = prevKey;
  }
});
