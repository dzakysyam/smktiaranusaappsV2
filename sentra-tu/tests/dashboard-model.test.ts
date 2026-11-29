import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  actionItems,
  buildRows,
  dailyUpdates,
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

test("tren harian hanya dihitung dari baris bertanggal", () => {
  assert.equal(dailyUpdates(buildRows(previewLetters, previewReports)), null);
  const daily = dailyUpdates(buildRows(previewLetters, previewReports, previewRowMeta));
  assert.ok(daily);
  assert.equal(daily.points.length, 7);
  assert.equal(daily.points[6].value, 4);
  assert.equal(daily.total, daily.points.reduce((sum, p) => sum + p.value, 0));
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
