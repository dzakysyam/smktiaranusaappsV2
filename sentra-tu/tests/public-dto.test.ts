import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  NAME_UNAVAILABLE,
  toClientActor,
  toLetterTimeline,
  toPublicLetter,
  toPublicPayment,
  toPublicReport,
  toPublicStudent,
  toReportVersionHistory,
} from "../src/lib/public-dto";
import { Dashboard } from "../src/app/ui";
import { AppShell } from "../src/app/app-shell";

test("DTO publik tidak membocorkan NIP mentah, authorId, createdBy, recordedBy, atau buktiPath", () => {
  const actor = { subject: "humanis:nip:9000000000000005", role: "tu_staff" as const, displayName: "Demo Petugas TU" };
  const clientActor = toClientActor(actor);
  assert.deepEqual(clientActor, { role: "tu_staff", displayName: "Demo Petugas TU" });
  assert.equal("subject" in clientActor, false);

  const pubLetter = toPublicLetter(
    { id: "l-1", subject: "Undangan", recipient: "Komite", authorId: actor.subject, status: "DRAFT" },
    actor,
  );
  assert.equal(pubLetter.isMine, true);
  assert.equal("authorId" in pubLetter, false);

  const pubReport = toPublicReport(
    {
      id: "r-1",
      authorId: "humanis:nip:9000000000000006",
      version: 2,
      status: "APPROVED",
      syncStatus: "SENT",
      summary: { verifiedLetters: 3, submittedLetters: 0 },
      feedback: "Disetujui",
    },
    actor,
  );
  assert.equal(pubReport.isMine, false);
  assert.equal("authorId" in pubReport, false);

  const pubStudent = toPublicStudent({
    id: "s-1",
    nis: "2026001",
    nama: "Bima",
    createdBy: actor.subject,
    updatedBy: actor.subject,
    deletedAt: null,
  });
  assert.equal("createdBy" in pubStudent, false);
  assert.equal("updatedBy" in pubStudent, false);
  assert.equal("deletedAt" in pubStudent, false);

  const pubPayment = toPublicPayment(
    {
      id: "p-1",
      amount: 350000,
      recordedBy: actor.subject,
      verifiedBy: "humanis:nip:9000000000000006",
      voidedBy: null,
      buktiPath: "secret-uuid.jpg",
    },
    actor,
  );
  assert.equal(pubPayment.recordedByMe, true);
  assert.equal(pubPayment.hasProof, true);
  assert.equal("recordedBy" in pubPayment, false);
  assert.equal("buktiPath" in pubPayment, false);
});

test("timeline surat dan riwayat versi laporan ramah dibaca tanpa ID pelaku mentah", () => {
  const timeline = toLetterTimeline([
    {
      letterId: "l-1",
      action: "SUBMIT",
      actorId: "humanis:nip:9000000000000005",
      actorName: "Rina Staff",
      actorRole: "tu_staff",
      createdAt: new Date("2026-12-03T04:00:00.000Z"),
    },
    {
      letterId: "l-1",
      action: "CREATE",
      actorId: "humanis:nip:9000000000000005",
      actorName: null,
      actorRole: null,
      createdAt: new Date("2026-12-03T03:00:00.000Z"),
    },
  ]);

  assert.equal(timeline.length, 2);
  assert.equal(timeline[0]?.label, "Draf dibuat");
  assert.equal(timeline[0]?.actorLabel, NAME_UNAVAILABLE);
  assert.equal(timeline[1]?.label, "Diajukan");
  assert.equal(timeline[1]?.actorLabel, "Rina Staff (Staff TU)");
  assert.doesNotMatch(JSON.stringify(timeline), /9000000000000005/);

  const history = toReportVersionHistory([
    {
      id: "r-1",
      authorId: "humanis:nip:9000000000000005",
      version: 1,
      status: "REVISION",
      syncStatus: "SENT",
      summary: { verifiedLetters: 1, submittedLetters: 1 },
      feedback: "Lengkapi data",
      createdAt: new Date("2026-12-01T02:00:00.000Z"),
    },
    {
      id: "r-1",
      authorId: "humanis:nip:9000000000000005",
      version: 2,
      status: "APPROVED",
      syncStatus: "SENT",
      summary: { verifiedLetters: 2, submittedLetters: 0 },
      feedback: "Disetujui",
      createdAt: new Date("2026-12-02T02:00:00.000Z"),
    },
  ]);
  assert.equal(history[0]?.version, 2);
  assert.equal(history[0]?.statusLabel, "Disetujui");
  assert.equal(history[1]?.version, 1);
  assert.doesNotMatch(JSON.stringify(history), /9000000000000005/);
});

test("AppShell dan Dashboard menerima ClientActor dan PublicLetter tanpa membocorkan NIP", () => {
  const clientActor = toClientActor({
    subject: "humanis:nip:9000000000000005",
    role: "tu_staff",
    displayName: "Demo Petugas TU",
  });
  const html = renderToStaticMarkup(
    createElement(
      AppShell,
      { title: "Surat keluar", actor: clientActor },
      createElement(Dashboard, {
        actor: clientActor,
        letters: [{ id: "l-1", subject: "Undangan", recipient: "Wali murid", status: "DRAFT", isMine: true }],
        reports: [],
        tab: "surat",
      }),
    ),
  );
  assert.match(html, /Ajukan/);
  assert.match(html, /Demo Petugas TU/);
  assert.doesNotMatch(html, /9000000000000005|ID:/);
});
