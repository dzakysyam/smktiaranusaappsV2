import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  actionItems,
  buildRows,
  filterRows,
  letterSegments,
  paginate,
  reportSegments,
  syncSegments,
} from "../src/lib/dashboard-model";
import {
  previewLetters,
  previewReports,
  previewRowMeta,
} from "../src/app/preview/preview-fixtures";

test("ringkasan status menghitung jumlah nyata tanpa mengarang nilai", () => {
  const letters = letterSegments(previewLetters);
  assert.equal(letters.reduce((sum, s) => sum + s.count, 0), previewLetters.length);
  assert.deepEqual(letters.map(s => s.count), [3, 5, 6]);
  assert.equal(reportSegments(previewReports).reduce((sum, s) => sum + s.count, 0), previewReports.length);
  assert.equal(syncSegments(previewReports).find(s => s.key === "FAILED")?.count, 1);
  assert.deepEqual(letterSegments([]).map(s => s.count), [0, 0, 0]);
});

test("antrean tindakan mengikuti status surat dan laporan", () => {
  const items = Object.fromEntries(actionItems(previewLetters, previewReports).map(i => [i.key, i.count]));
  assert.deepEqual(items, { letters: 5, revisions: 1, decision: 2, failed: 1 });
  const empty = actionItems([], []);
  assert.ok(empty.every(item => item.count === 0 && item.tone === "neutral"));
});

test("baris kerja diurutkan dari yang perlu tindakan dan bisa difilter", () => {
  const rows = buildRows(previewLetters, previewReports, previewRowMeta);
  assert.equal(rows.length, previewLetters.length + previewReports.length);
  assert.equal(rows[0].syncLabel, "Gagal terkirim");
  assert.equal(rows[1].statusLabel, "Perlu revisi");
  assert.ok(rows.slice(0, 8).every(r => r.group === "attention"));

  assert.ok(filterRows(rows, { tab: "surat", group: "all", query: "" }).every(r => r.kind === "surat"));
  assert.ok(filterRows(rows, { tab: "all", group: "draft", query: "" }).every(r => r.group === "draft"));
  const found = filterRows(rows, { tab: "all", group: "all", query: "  KOMITE " });
  assert.ok(found.length >= 2 && found.every(r => /komite/i.test(`${r.title} ${r.party}`)));
  assert.equal(filterRows(rows, { tab: "all", group: "all", query: "tidak ada yang cocok" }).length, 0);
});

test("halaman tabel dibatasi dan tidak keluar rentang", () => {
  const rows = buildRows(previewLetters, previewReports, previewRowMeta);
  const first = paginate(rows, 1, 8);
  assert.equal(first.items.length, 8);
  assert.equal(first.pageCount, 3);
  assert.equal(paginate(rows, 99, 8).page, 3);
  assert.equal(paginate([], 1, 8).start, 0);
});

test("fixture pratinjau hanya diimpor rute pratinjau dan tes", () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap(name => {
      const full = join(dir, name);
      return statSync(full).isDirectory() ? walk(full) : /\.(ts|tsx)$/.test(name) ? [full] : [];
    });
  const offenders = walk("src").filter(file => {
    const normalized = file.replace(/\\/g, "/");
    if (normalized.startsWith("src/app/preview/")) return false;
    return readFileSync(file, "utf8").includes("preview-fixtures");
  });
  assert.deepEqual(offenders, []);
  for (const real of ["src/app/dashboard/page.tsx", "src/app/work-overview.tsx"]) {
    assert.doesNotMatch(readFileSync(real, "utf8"), /pratinjau|preview-fixtures/i);
  }
});

import {
  bucketKey,
  buildBuckets,
  cashSeries,
  comparePeriods,
  followUps,
  sortRows,
  waitingLabel,
  workSeries,
} from "../src/lib/dashboard-model";
import {
  fixtureLetters,
  fixtureNow,
  fixturePayments,
  fixtureReports,
  fixtureRowMeta,
} from "./fixtures/dashboard-fixture";

test("fixture Beranda berisi 40 baris dengan kasus tepi", () => {
  const rows = buildRows(fixtureLetters, fixtureReports, fixtureRowMeta);
  assert.equal(rows.length, 40);
  assert.equal(rows.filter(r => r.syncLabel === "Gagal terkirim").length, 2);
  assert.equal(rows.filter(r => !r.updatedAt).length, 1);
});

test("periode memakai kalender WIB dan minggu mulai Senin", () => {
  assert.equal(bucketKey("2026-12-06T17:30:00Z", "harian"), "2026-12-07");
  assert.equal(bucketKey("2026-12-06T23:59:00+07:00", "mingguan"), "W:2026-11-30");
  assert.equal(bucketKey("2026-12-07T00:01:00+07:00", "mingguan"), "W:2026-12-07");
  assert.equal(buildBuckets(fixtureNow, "harian").length, 14);
  assert.equal(buildBuckets(fixtureNow, "mingguan").at(-1)?.key, "W:2026-12-07");
  assert.deepEqual(buildBuckets(fixtureNow, "bulanan").map(b => b.label), ["Jul", "Agu", "Sep", "Okt", "Nov", "Des"]);
});

test("uang masuk hanya menghitung pembayaran diterima menurut tanggal bayar", () => {
  const harian = cashSeries(fixturePayments, fixtureNow, "harian");
  assert.equal(harian.at(-1)?.value, 750_000);
  const mingguan = comparePeriods(cashSeries(fixturePayments, fixtureNow, "mingguan"));
  assert.deepEqual(mingguan, { current: 750_000, previous: 700_000, delta: 50_000 });
  const kosong = comparePeriods(cashSeries([], fixtureNow, "harian"));
  assert.equal(kosong.delta, null);
});

test("tren pekerjaan mengabaikan baris tanpa tanggal", () => {
  const rows = buildRows(fixtureLetters, fixtureReports, fixtureRowMeta);
  const total = workSeries(rows, fixtureNow, "bulanan").reduce((s, p) => s + p.value, 0);
  assert.equal(total, 39);
});

test("antrean tindak lanjut mendahulukan gagal kirim lalu yang paling lama menunggu", () => {
  const rows = buildRows(fixtureLetters, fixtureReports, fixtureRowMeta);
  const queue = followUps(rows, fixturePayments, fixtureNow);
  assert.equal(queue[0].detail, "Gagal terkirim");
  assert.equal(queue[1].detail, "Gagal terkirim");
  assert.equal(queue.filter(q => q.kind === "pembayaran").length, 1);
  const surat = queue.filter(q => q.kind === "surat");
  assert.equal(surat[0].waitingDays, 25);
  assert.ok(surat.slice(0, 3).every(q => (q.waitingDays ?? 0) >= 19));
  assert.equal(waitingLabel(null), "Tanggal belum tercatat");
  assert.equal(waitingLabel(0), "Sejak hari ini");
});

test("urutan tabel bisa dibalik dan baris tanpa tanggal tetap di bawah", () => {
  const rows = buildRows(fixtureLetters, fixtureReports, fixtureRowMeta);
  const terbaru = sortRows(rows, "diperbarui", "desc");
  assert.equal(terbaru.at(-1)?.updatedAt, null);
  assert.ok((terbaru[0].updatedAt ?? "") >= (terbaru[1].updatedAt ?? ""));
  const terlama = sortRows(rows, "diperbarui", "asc");
  assert.equal(terlama.at(-1)?.updatedAt, null);
  const az = sortRows(rows, "pekerjaan", "asc");
  assert.ok(az[0].title.localeCompare(az[1].title, "id") <= 0);
  assert.equal(sortRows(rows, "prioritas", "asc"), rows);
});
