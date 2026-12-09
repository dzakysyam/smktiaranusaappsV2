import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";

import Preview from "../src/app/preview/[section]/page";

const render = async (section: string) => renderToStaticMarkup(
  await Preview({ params: Promise.resolve({ section }) }),
);

test("preview dev memakai komponen asli tanpa sesi dan tanpa akses mutasi", async () => {
  const previous = process.env.NODE_ENV;
  try {
    Object.assign(process.env, { NODE_ENV: "development" });
    for (const section of ["dashboard", "surat-masuk", "surat-keluar", "laporan", "keuangan"]) {
      const html = await render(section);
      assert.match(html, /Pratinjau desain/);
      assert.match(html, /bukan data resmi sekolah/);
      assert.doesNotMatch(html, /PREVIEW \/ DATA DEMO/);
      if (section !== "dashboard") assert.match(html, /inert=""/);
    }
    assert.match(await render("surat-keluar"), /Buat draf surat/);
    assert.match(await render("keuangan"), /Cari siswa/);
  } finally {
    if (previous === undefined) delete (process.env as Record<string, string | undefined>).NODE_ENV;
    else Object.assign(process.env, { NODE_ENV: previous });
  }
});

test("dashboard pratinjau menampilkan prioritas kerja dari fixture sintetis", async () => {
  const previous = process.env.NODE_ENV;
  try {
    Object.assign(process.env, { NODE_ENV: "development" });
    const html = await render("dashboard");
    for (const text of [
      "Perlu tindakan",
      "Surat keluar",
      "Laporan",
      "Pengiriman ke Humanis",
      "Pembayaran murid",
      "Tren pekerjaan",
      "Perlu ditindaklanjuti",
      "Daftar pekerjaan",
      "Aktivitas terbaru",
      "Gagal terkirim ke Humanis",
    ]) {
      assert.ok(html.includes(text), `Teks ${text} tidak ditemukan`);
    }
    assert.match(html, /href="\/preview\/surat-keluar"/);
    assert.match(html, /href="\/preview\/laporan"/);
    assert.match(html, /href="\/preview\/keuangan"/);
    assert.doesNotMatch(html, /Belum ada pembayaran|Belum tersedia/);
    assert.doesNotMatch(html, /[—–]/);
  } finally {
    if (previous === undefined) delete (process.env as Record<string, string | undefined>).NODE_ENV;
    else Object.assign(process.env, { NODE_ENV: previous });
  }
});

test("preview tidak tersedia pada production build", async () => {
  const previous = process.env.NODE_ENV;
  try {
    Object.assign(process.env, { NODE_ENV: "production" });
    await assert.rejects(render("dashboard"), /NEXT_HTTP_ERROR_FALLBACK;404/);
  } finally {
    if (previous === undefined) delete (process.env as Record<string, string | undefined>).NODE_ENV;
    else Object.assign(process.env, { NODE_ENV: previous });
  }
});
