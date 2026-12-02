import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  paginateRows,
  readTableUrlState,
  sortRows,
  writeTableUrlSearch,
} from "../src/lib/data-table-utils";
import { AppShell } from "../src/app/app-shell";
import { DataTable, type DataTableColumn } from "../src/app/data-table";
import { KeuanganPanel } from "../src/app/keuangan-panel";
import { WorkOverview } from "../src/app/work-overview";
import { buildFinanceOverview } from "../src/lib/dashboard-model";

type SampleRow = { id: string; label: string; amount: number; status: string };

const sampleColumns: DataTableColumn<SampleRow>[] = [
  { key: "label", label: "Tagihan", priority: 1, sticky: "left", sortValue: r => r.label, render: r => r.label },
  { key: "amount", label: "Nominal", priority: 1, align: "right", sortValue: r => r.amount, render: r => `Rp ${r.amount}` },
  { key: "status", label: "Status", priority: 2, render: r => r.status },
];

test("utilitas DataTable: paginasi >100 baris, pengurutan, dan sinkronisasi URL", () => {
  const many: SampleRow[] = Array.from({ length: 125 }, (_, i) => ({
    id: `id-${i + 1}`,
    label: `SPP-${String(i + 1).padStart(3, "0")}`,
    amount: (i + 1) * 1000,
    status: i % 2 === 0 ? "VERIFIED" : "PENDING",
  }));

  const p1 = paginateRows(many, 1, 25);
  assert.equal(p1.totalRows, 125);
  assert.equal(p1.totalPages, 5);
  assert.equal(p1.items.length, 25);

  const clamped = paginateRows(many, 99, 25);
  assert.equal(clamped.page, 5);
  assert.equal(clamped.items[0].id, "id-101");

  const desc = sortRows(many.slice(0, 3), { key: "amount", direction: "desc" }, { amount: r => r.amount });
  assert.deepEqual(desc.map(r => r.amount), [3000, 2000, 1000]);

  const qs = writeTableUrlSearch("?other=1", "riwayat", ["status", "kind"], {
    query: "BUKTI-01",
    filters: { status: "PENDING" },
    sort: { key: "amount", direction: "desc" },
    page: 2,
  });
  const parsed = readTableUrlState(qs, "riwayat", ["status", "kind"]);
  assert.equal(parsed.query, "BUKTI-01");
  assert.deepEqual(parsed.filters, { status: "PENDING" });
  assert.deepEqual(parsed.sort, { key: "amount", direction: "desc" });
  assert.equal(parsed.page, 2);
});

test("DataTable merender state memuat, akses ditolak, gagal coba lagi, dan kosong", () => {
  const loadingHtml = renderToStaticMarkup(
    createElement(DataTable<SampleRow>, {
      rows: [],
      rowKey: r => r.id,
      columns: sampleColumns,
      loading: true,
      emptyMessage: "Kosong",
    }),
  );
  assert.match(loadingHtml, /aria-busy="true"/);

  const deniedHtml = renderToStaticMarkup(
    createElement(DataTable<SampleRow>, {
      rows: [],
      rowKey: r => r.id,
      columns: sampleColumns,
      denied: "Role tidak diizinkan",
      emptyMessage: "Kosong",
    }),
  );
  assert.match(deniedHtml, /Akses ditolak/);

  const errorHtml = renderToStaticMarkup(
    createElement(DataTable<SampleRow>, {
      rows: [],
      rowKey: r => r.id,
      columns: sampleColumns,
      error: "Koneksi terputus",
      onRetry: () => {},
      emptyMessage: "Kosong",
    }),
  );
  assert.match(errorHtml, /Coba lagi/);

  const emptyHtml = renderToStaticMarkup(
    createElement(DataTable<SampleRow>, {
      rows: [],
      rowKey: r => r.id,
      columns: sampleColumns,
      emptyMessage: "Belum ada pembayaran",
      emptyHint: "Cari siswa lebih dahulu",
      updatedAt: "12:30 WIB",
    }),
  );
  assert.match(emptyHtml, /Belum ada pembayaran/);
  assert.match(emptyHtml, /Diperbarui 12:30 WIB/);
  assert.doesNotMatch(emptyHtml, /[—–]/);
});

import { NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { seal } from "../src/lib/auth";
import { ROLE_LABEL, isTuHead } from "../src/lib/roles";
import { POST as assignmentPost } from "../src/app/api/master/assignments/route";

test("AppShell menyembunyikan ruang kerja TU untuk role admin dan menampilkan Data master", () => {
  const adminHtml = renderToStaticMarkup(
    createElement(
      AppShell,
      { title: "Data master", actor: { subject: "humanis:nip:9000000000000002", role: "admin" } },
      createElement("div", null, "Isi master"),
    ),
  );
  assert.match(adminHtml, /href="\/master"/);
  assert.doesNotMatch(adminHtml, /href="\/dashboard"/);
  assert.doesNotMatch(adminHtml, /href="\/keuangan"/);
  assert.doesNotMatch(adminHtml, /href="\/surat"/);

  const staffHtml = renderToStaticMarkup(
    createElement(
      AppShell,
      { title: "Beranda", actor: { subject: "humanis:nip:9000000000000005", role: "tu_staff" } },
      createElement("div", null, "Isi beranda"),
    ),
  );
  assert.match(staffHtml, /href="\/dashboard"/);
  assert.match(staffHtml, /href="\/keuangan"/);
  assert.doesNotMatch(staffHtml, /href="\/master"/);

  const verifierHtml = renderToStaticMarkup(
    createElement(
      AppShell,
      { title: "Beranda", actor: { subject: "humanis:nip:9000000000000006", role: "tu_head" } },
      createElement("div", null, "Isi beranda"),
    ),
  );
  assert.match(verifierHtml, /href="\/master"/);
  assert.match(verifierHtml, /Kepala TU/);
});

test("Label peran resmi (Staff TU, Kepala TU) dan kompatibilitas tu_head/tu_verifier + kunci penugasan", async () => {
  assert.equal(ROLE_LABEL.tu_staff, "Staff TU");
  assert.equal(ROLE_LABEL.tu_head, "Kepala TU");
  assert.equal(ROLE_LABEL.tu_verifier, "Kepala TU");
  assert.equal(isTuHead("tu_head"), true);
  assert.equal(isTuHead("tu_verifier"), true);
  assert.equal(isTuHead("tu_staff"), false);

  const prevKey = process.env.SESSION_KEY;
  process.env.SESSION_KEY = randomBytes(32).toString("hex");
  try {
    const anonReq = new NextRequest("http://localhost:3100/api/master/assignments", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3100" },
      body: JSON.stringify({ subjectNip: "9000000000000099" }),
    });
    assert.equal((await assignmentPost(anonReq)).status, 401);

    const makeReq = (role: "tu_staff" | "principal" | "tu_head" | "admin", nip = "9000000000000099") => {
      const r = new NextRequest("http://localhost:3100/api/master/assignments", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3100" },
        body: JSON.stringify({ subjectNip: nip }),
      });
      r.cookies.set("tu_session", seal({ actor: { subject: `uji-${role}`, role }, expires: Date.now() + 60_000 }));
      return r;
    };

    assert.equal((await assignmentPost(makeReq("tu_staff"))).status, 403);
    assert.equal((await assignmentPost(makeReq("principal"))).status, 403);
    assert.equal((await assignmentPost(makeReq("admin", "abc"))).status, 400);
    assert.equal((await assignmentPost(makeReq("tu_head", "abc"))).status, 400);
  } finally {
    if (prevKey === undefined) delete process.env.SESSION_KEY;
    else process.env.SESSION_KEY = prevKey;
  }
});

test("KeuanganPanel merender DataTable dan action bar mobile untuk peran TU", () => {
  const staffHtml = renderToStaticMarkup(
    createElement(KeuanganPanel, {
      actor: { subject: "humanis:nip:9000000000000005", role: "tu_staff" },
    }),
  );
  assert.match(staffHtml, /dt-mobile-primary/);
  assert.match(staffHtml, /Filter &amp; Urutkan/);
  assert.doesNotMatch(staffHtml, /[—–]/);
});

test("Beranda menghitung pembayaran DITERIMA dan VERIFIED bersama dan memisahkan PENDING serta mengabaikan DIBATALKAN", () => {
  assert.equal(buildFinanceOverview([]), null);
  const summary = buildFinanceOverview([
    { payments: [{ status: "DITERIMA" }, { status: "DIBATALKAN" }] },
    { payments: [{ status: "VERIFIED" }, { status: "PENDING" }, { status: "REJECTED" }] },
    { payments: [{ status: "DITERIMA" }, { status: "VOIDED" }] },
  ]);
  assert.deepEqual(summary, {
    totalCharges: 3,
    verifiedCount: 3,
    pendingCount: 1,
  });

  const html = renderToStaticMarkup(
    createElement(WorkOverview, {
      letters: [],
      reports: [],
      financeSummary: summary,
    }),
  );
  assert.match(html, /Pembayaran murid/);
  assert.match(html, /Sudah dibayar/);
  assert.match(html, /diterima dari 4 pembayaran/);
  assert.match(html, /Tagihan tercatat: 3/);
});

test("AppShell menampilkan judul halaman aktif, pita Data demo, dan nama akun tanpa membocorkan ID mentah di teks", () => {
  const html = renderToStaticMarkup(
    createElement(
      AppShell,
      {
        title: "Laporan pembiayaan",
        isDemoMode: true,
        actor: {
          subject: "humanis:nip:9000000000000006",
          role: "tu_head",
          displayName: "Ibu Sari",
        },
      },
      createElement("div", null, "Isi"),
    ),
  );
  assert.match(html, /<strong class="app-topbar-heading">Laporan pembiayaan<\/strong>/);
  assert.match(html, /Data demo/);
  assert.match(html, /<span class="app-account-name">Ibu Sari<\/span>/);
  assert.doesNotMatch(html, /<span class="app-account-name">humanis:nip:/);
  assert.doesNotMatch(html, /Dashboard SENTRA/);
});
