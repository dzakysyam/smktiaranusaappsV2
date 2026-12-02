import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { seal } from "../src/lib/auth";
import {
  MemoryStore,
  applyDecision,
  createFinanceMonthlyReport,
  flushOutbox,
  type Actor,
} from "../src/lib/workflow";
import { POST as financeMonthlyPost } from "../src/app/api/reports/finance-monthly/route";

const head: Actor = { subject: "head-1", role: "tu_head" };
const staff: Actor = { subject: "staff-1", role: "tu_staff" };
const principal: Actor = { subject: "kepsek-1", role: "principal" };

test("Pengajuan laporan bulanan pembiayaan ke Humanis: khusus Kepala TU, tanpa PII murid, keputusan Kepsek tersimpan", async () => {
  const db = new MemoryStore();

  // Staff TU dan Kepala Sekolah ditolak 403 mengajukan laporan bulanan pembiayaan
  await assert.rejects(
    createFinanceMonthlyReport(db, staff, {
      month: "2026-07",
      totals: { billed: 1_000_000, received: 750_000, arrears: 250_000, percentText: "75.0%" },
      byJenis: [{ jenis: "SPP", billed: 1_000_000, received: 750_000, arrears: 250_000, percentText: "75.0%" }],
    }),
    (e: { status?: number }) => e.status === 403,
  );
  await assert.rejects(
    createFinanceMonthlyReport(db, principal, {
      month: "2026-07",
      totals: { billed: 1_000_000, received: 750_000, arrears: 250_000, percentText: "75.0%" },
      byJenis: [{ jenis: "SPP", billed: 1_000_000, received: 750_000, arrears: 250_000, percentText: "75.0%" }],
    }),
    (e: { status?: number }) => e.status === 403,
  );

  const report = await createFinanceMonthlyReport(db, head, {
    month: "2026-07",
    totals: { billed: 1_000_000, received: 750_000, arrears: 250_000, percentText: "75.0%" },
    byJenis: [
      { jenis: "PANGKAL", billed: 0, received: 0, arrears: 0, percentText: "Tidak ada tagihan" },
      { jenis: "SPP", billed: 1_000_000, received: 750_000, arrears: 250_000, percentText: "75.0%" },
      { jenis: "KEGIATAN", billed: 0, received: 0, arrears: 0, percentText: "Tidak ada tagihan" },
    ],
  });

  assert.equal(report.status, "SUBMITTED");
  assert.equal(report.syncStatus, "PENDING");
  const pending = await db.pending();
  assert.equal(pending.length, 1);

  const payloadStr = JSON.stringify(pending[0].payload);
  assert.match(payloadStr, /2026-07/);
  assert.match(payloadStr, /financeByJenis/);
  // Tidak ada data pribadi murid di payload outbox
  assert.doesNotMatch(payloadStr, /\b(nisn|kontakWali|studentId|studentDetails)\b/i);

  let sentCount = 0;
  await flushOutbox(db, async () => {
    sentCount += 1;
  });
  assert.equal(sentCount, 1);

  const approved = await applyDecision(db, {
    id: "dec-fin-1",
    reportId: report.id,
    version: 1,
    action: "approve",
    feedback: "Realisasi Juli sudah baik",
    actor: "kepsek-humanis",
  });
  assert.equal(approved?.status, "APPROVED");
  assert.equal(approved?.feedback, "Realisasi Juli sudah baik");
});

test("POST /api/reports/finance-monthly menolak tanpa sesi (401) dan Staff TU (403)", async () => {
  const prevKey = process.env.SESSION_KEY;
  process.env.SESSION_KEY = randomBytes(32).toString("hex");
  try {
    const anon = new NextRequest("http://localhost:3100/api/reports/finance-monthly", {
      method: "POST",
      headers: { origin: "http://localhost:3100", "content-type": "application/json" },
      body: JSON.stringify({ month: "2026-07" }),
    });
    assert.equal((await financeMonthlyPost(anon)).status, 401);

    const staffReq = new NextRequest("http://localhost:3100/api/reports/finance-monthly", {
      method: "POST",
      headers: { origin: "http://localhost:3100", "content-type": "application/json" },
      body: JSON.stringify({ month: "2026-07" }),
    });
    staffReq.cookies.set("tu_session", seal({ actor: staff, expires: Date.now() + 60_000 }));
    assert.equal((await financeMonthlyPost(staffReq)).status, 403);
  } finally {
    if (prevKey === undefined) delete process.env.SESSION_KEY;
    else process.env.SESSION_KEY = prevKey;
  }
});
