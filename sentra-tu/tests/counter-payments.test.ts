import test from "node:test";
import assert from "node:assert/strict";
import {
  CounterMemoryStore,
  computeOldestAllocations,
  formatReceiptNo,
  listTodayCounterPayments,
  recordCounterPayment,
  voidCounterPayment,
} from "../src/lib/counter-payments";
import type { Actor } from "../src/lib/workflow";

const staff: Actor = { subject: "staff-1", role: "tu_staff" };
const head: Actor = { subject: "head-1", role: "tu_head" };
const principal: Actor = { subject: "kepsek-1", role: "principal" };

test("Alokasi otomatis menutup tunggakan terlama lebih dulu & tolak kelebihan atau nominal <= 0", () => {
  const open = [
    { id: "c-aug", jenis: "SPP" as const, period: "2026-08", remaining: 250_000, createdAt: new Date("2026-07-02") },
    { id: "c-jul", jenis: "SPP" as const, period: "2026-07", remaining: 250_000, createdAt: new Date("2026-07-01") },
    { id: "c-sep", jenis: "SPP" as const, period: "2026-09", remaining: 250_000, createdAt: new Date("2026-07-03") },
  ];
  const alloc = computeOldestAllocations(open, 400_000);
  assert.deepEqual(alloc, [
    { chargeId: "c-jul", nominal: 250_000 },
    { chargeId: "c-aug", nominal: 150_000 },
  ]);

  assert.throws(() => computeOldestAllocations(open, 0), (e: { status?: number }) => e.status === 400);
  assert.throws(() => computeOldestAllocations(open, -5000), (e: { status?: number }) => e.status === 400);
  assert.throws(() => computeOldestAllocations(open, 800_000), (e: { status?: number }) => e.status === 409);
  assert.equal(formatReceiptNo(2026, 7), "KW/2026/00007");
});

test("Input loket langsung DITERIMA mengurangi tunggakan, void Kepala TU mengembalikan, Staff TU 403", async () => {
  const db = new CounterMemoryStore();
  db.students.set("s1", {
    id: "s1",
    nis: "20261001",
    nama: "Murid Uji",
    rombel: "X TJKT 1",
    tingkat: 10,
    jurusan: "TJKT",
    angkatan: 2026,
    status: "AKTIF",
    studentRef: "DEMO-20261001",
  });
  db.charges.push(
    { id: "c1", studentId: "s1", studentRef: "DEMO-20261001", jenis: "PANGKAL", period: "PANGKAL-2026", amount: 1_000_000, createdAt: new Date("2026-07-01") },
    { id: "c2", studentId: "s1", studentRef: "DEMO-20261001", jenis: "SPP", period: "2026-07", amount: 250_000, createdAt: new Date("2026-07-02") },
  );

  // Principal ditolak 403 input pembayaran
  await assert.rejects(
    recordCounterPayment(db, principal, { studentId: "s1", amount: 500_000, metode: "TUNAI" }),
    (e: { status?: number }) => e.status === 403,
  );

  // Cicilan Pangkal 600rb langsung DITERIMA -> sisa Pangkal 400rb + SPP 250rb
  const p1 = await recordCounterPayment(db, staff, {
    studentId: "s1",
    amount: 600_000,
    metode: "TUNAI",
  });
  assert.equal(p1.status, "DITERIMA");
  assert.match(p1.receiptNo, /^KW\/\d{4}\/00001$/);
  assert.deepEqual(p1.allocations, [{ chargeId: "c1", nominal: 600_000 }]);

  // Staff TU membayar 650rb sekaligus menutup sisa Pangkal 400rb + SPP 2026-07 250rb
  const p2 = await recordCounterPayment(db, staff, {
    studentId: "s1",
    amount: 650_000,
    metode: "TRANSFER",
  });
  assert.deepEqual(p2.allocations, [
    { chargeId: "c1", nominal: 400_000 },
    { chargeId: "c2", nominal: 250_000 },
  ]);

  // Daftar pembayaran hari ini memuat p1 & p2
  const todayList = await listTodayCounterPayments(db, head);
  assert.equal(todayList.length, 2);

  // Staff TU ditolak 403 melakukan void
  await assert.rejects(
    voidCounterPayment(db, staff, p2.id, "Salah klik"),
    (e: { status?: number }) => e.status === 403,
  );

  // Kepala TU wajib memberi alasan saat void
  await assert.rejects(
    voidCounterPayment(db, head, p2.id, "   "),
    (e: { status?: number }) => e.status === 400,
  );

  const voided = await voidCounterPayment(db, head, p2.id, "Nominal salah input");
  assert.equal(voided.status, "DIBATALKAN");

  // Setelah void p2, sisa tunggakan 650rb kembali terbuka (bisa dibayar lagi 650rb)
  const p3 = await recordCounterPayment(db, head, {
    studentId: "s1",
    amount: 650_000,
    metode: "TUNAI",
  });
  assert.equal(p3.status, "DITERIMA");
  assert.notEqual(p3.receiptNo, p2.receiptNo);
});

test("Nomor kwitansi tidak dobel saat dua pembayaran diinput bersamaan", async () => {
  const db = new CounterMemoryStore();
  db.students.set("s1", {
    id: "s1",
    nis: "20261001",
    nama: "Murid Uji",
    rombel: "X TJKT 1",
    tingkat: 10,
    jurusan: "TJKT",
    angkatan: 2026,
    status: "AKTIF",
    studentRef: "DEMO-20261001",
  });
  db.charges.push(
    { id: "c1", studentId: "s1", studentRef: "DEMO-20261001", jenis: "SPP", period: "2026-07", amount: 250_000, createdAt: new Date("2026-07-01") },
    { id: "c2", studentId: "s1", studentRef: "DEMO-20261001", jenis: "SPP", period: "2026-08", amount: 250_000, createdAt: new Date("2026-07-02") },
  );

  const [a, b] = await Promise.all([
    recordCounterPayment(db, staff, { studentId: "s1", chargeIds: ["c1"], amount: 250_000, metode: "TUNAI" }),
    recordCounterPayment(db, staff, { studentId: "s1", chargeIds: ["c2"], amount: 250_000, metode: "TUNAI" }),
  ]);
  assert.notEqual(a.receiptNo, b.receiptNo);
  assert.equal(new Set([a.receiptNo, b.receiptNo]).size, 2);
});
