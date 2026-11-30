import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import Home from "../src/app/page";
import Masuk from "../src/app/masuk/page";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { GET as startLogin } from "../src/app/api/auth/login/route";
import { POST as credentialLogin } from "../src/app/api/auth/credentials/route";
import { AppShell } from "../src/app/app-shell";
import { WorkOverview } from "../src/app/work-overview";
import { KeuanganPanel } from "../src/app/keuangan-panel";

test("beranda publik mengenalkan SENTRA dan menyediakan jalan masuk terpusat", () => {
  const html = renderToStaticMarkup(createElement(Home));
  assert.match(html, /Tata Usaha SMK Tiara Nusa One/);
  assert.match(html, /Surat keluar/);
  assert.match(html, /Keuangan siswa/);
  assert.match(html, /href="\/masuk"/);
  assert.doesNotMatch(html, /type="password"/);
  assert.doesNotMatch(html, /[—–]/);
});

test("beranda menampilkan preview modul dan manfaat tanpa data sekolah", () => {
  const previous = process.env.NODE_ENV;
  Object.assign(process.env, { NODE_ENV: "development" });
  let html: string;
  try {
    html = renderToStaticMarkup(createElement(Home));
  } finally {
    if (previous === undefined) delete (process.env as Record<string, string | undefined>).NODE_ENV;
    else Object.assign(process.env, { NODE_ENV: previous });
  }
  for (const label of [
    "PREVIEW / DATA DEMO",
    "Surat keluar",
    "Laporan TU",
    "Keuangan siswa",
    "Administrasi lebih rapi",
    "Proses kerja lebih cepat",
    "Jejak keputusan lebih jelas",
  ]) {
    assert.ok(html.includes(label), `Teks ${label} tidak ditemukan`);
  }
  assert.match(html, /href="\/preview\/surat-keluar"/);
  assert.match(html, /href="\/preview\/laporan"/);
  assert.match(html, /href="\/preview\/keuangan"/);
  assert.ok(html.indexOf('id="layanan"') < html.indexOf('id="manfaat"'));
  assert.doesNotMatch(html, /\b(?:nama siswa|NIS|nomor rekening)\b/i);
});

test("beranda produksi tidak mengiklankan preview lokal", () => {
  const previous = process.env.NODE_ENV;
  try {
    Object.assign(process.env, { NODE_ENV: "production" });
    const html = renderToStaticMarkup(createElement(Home));
    assert.doesNotMatch(html, /href="\/preview\//);
  } finally {
    if (previous === undefined) delete (process.env as Record<string, string | undefined>).NODE_ENV;
    else Object.assign(process.env, { NODE_ENV: previous });
  }
});

test("identitas resmi menggantikan placeholder di navbar dan halaman masuk", async () => {
  const shell = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  const login = renderToStaticMarkup(await Masuk({ searchParams: Promise.resolve({}) }));
  assert.match(shell, /branding\/sentra-logo\.png/);
  assert.match(login, /%2Fbranding%2Fsentra-logo\.png/);
  assert.doesNotMatch(shell, /className="brand-mark"/);
  assert.doesNotMatch(login, /class="login-card-mark"/);
});

test("judul beranda menyebut layanan TU tanpa slogan lama", () => {
  const html = renderToStaticMarkup(createElement(Home));
  assert.doesNotMatch(html, /Pekerjaan tertata\./);
  assert.match(html, /Administrasi Tata Usaha/);
});

test("ruang kerja memiliki navigasi nyata, identitas akun, dan logout", () => {
  const html = renderToStaticMarkup(
    createElement(
      AppShell,
      {
        title: "Surat keluar",
        actor: { subject: "Petugas Demo", role: "tu_staff" },
      },
      createElement("p", null, "Daftar surat"),
    ),
  );
  assert.match(html, /%2Fbranding%2Fsentra-logo\.png/);
  assert.match(html, /href="\/surat"/);
  assert.match(html, /href="\/dashboard"/);
  assert.match(html, /href="\/laporan"/);
  assert.match(html, /href="\/keuangan"/);
  assert.match(html, /action="\/api\/auth\/logout"/);
  assert.match(html, /Petugas Demo/);
  assert.doesNotMatch(html, /href="\/disposisi"|href="\/arsip"/);
});

test("dashboard menghitung data surat dan laporan tanpa mengarang keuangan", () => {
  const html = renderToStaticMarkup(
    createElement(WorkOverview, {
      letters: [
        { id: "a", subject: "Undangan", recipient: "Sekolah", authorId: "p", status: "SUBMITTED" },
      ],
      reports: [
        {
          id: "r",
          authorId: "p",
          version: 1,
          status: "SUBMITTED",
          syncStatus: "PENDING",
          summary: { verifiedLetters: 0, submittedLetters: 1 },
        },
      ],
    }),
  );
  assert.match(html, /Perlu tindakan/);
  assert.match(html, /Surat menunggu verifikasi/);
  assert.match(html, /Laporan menunggu keputusan/);
  assert.match(html, /Pengiriman ke Humanis/);
  assert.match(html, /Sumber data:/);
  assert.match(html, /Undangan/);
  assert.match(html, /Belum tersedia/);
  assert.doesNotMatch(html, /Data Demo|\bRp\b|Pratinjau desain/);
  assert.doesNotMatch(html, /Aktivitas terbaru|Pembaruan per hari/);
  assert.doesNotMatch(html, /[—–]/);
});

test("keuangan belum memuat data sampai petugas mencari siswa", () => {
  const html = renderToStaticMarkup(
    createElement(KeuanganPanel, { actor: { subject: "p", role: "tu_staff" } }),
  );
  assert.match(html, /Cari tagihan berdasarkan referensi siswa/);
  assert.match(html, /Belum ada data tagihan yang ditampilkan/);
  assert.doesNotMatch(html, /Rp 0|contoh SISWA-0001/);
});

test("halaman masuk memakai tata letak SRIKANDI dengan input aktif dan opsi SSO Humanis", async () => {
  const html = renderToStaticMarkup(
    await Masuk({ searchParams: Promise.resolve({ returnTo: "/laporan" }) }),
  );
  assert.match(html, /LOGIN AKUN/);
  assert.match(html, /<form[^>]*class="srikandi-form"/);
  assert.match(html, /name="identifier"/);
  assert.match(html, /name="password"/);
  assert.match(html, /Lihat Kata Sandi/);
  assert.match(html, /Ketik kode verifikasi/);
  assert.match(html, />MASUK</);
  assert.match(html, /href="\/api\/auth\/login\?returnTo=%2Flaporan"/);
  assert.doesNotMatch(html, /name="identifier"[^>]*disabled/);
  assert.doesNotMatch(html, /name="password"[^>]*disabled/);
  assert.doesNotMatch(html, /humanis_session/);
  assert.doesNotMatch(html, /[—–]/);
});

test("halaman masuk menawarkan preview lokal hanya saat development", async () => {
  const previous = process.env.NODE_ENV;
  try {
    Object.assign(process.env, { NODE_ENV: "development" });
    const html = renderToStaticMarkup(await Masuk({ searchParams: Promise.resolve({}) }));
    assert.match(html, /href="\/preview\/dashboard"/);
    assert.match(html, /PREVIEW \/ DATA DEMO/);
    Object.assign(process.env, { NODE_ENV: "production" });
    const production = renderToStaticMarkup(await Masuk({ searchParams: Promise.resolve({}) }));
    assert.doesNotMatch(production, /href="\/preview\/dashboard"/);
  } finally {
    if (previous === undefined) delete (process.env as Record<string, string | undefined>).NODE_ENV;
    else Object.assign(process.env, { NODE_ENV: previous });
  }
});

test("tujuan kembali eksternal tidak diteruskan ke alur autentikasi", async () => {
  const html = renderToStaticMarkup(
    await Masuk({ searchParams: Promise.resolve({ returnTo: "//example.com" }) }),
  );
  assert.match(html, /href="\/api\/auth\/login\?returnTo=%2Fsurat"/);
  assert.doesNotMatch(html, /example\.com/);
});

test("login tanpa penyedia OIDC yang lengkap gagal tertutup, bukan 500", async () => {
  const issuer = process.env.OIDC_ISSUER;
  const clientId = process.env.OIDC_CLIENT_ID;
  try {
    delete process.env.OIDC_ISSUER;
    delete process.env.OIDC_CLIENT_ID;
    const response = await startLogin(new NextRequest("http://localhost:3100/api/auth/login"));
    assert.equal(response.status, 503);
    assert.doesNotMatch(response.headers.get("location") || "", /humanis/i);

    const credResponse = await credentialLogin(
      new NextRequest("http://localhost:3100/api/auth/credentials", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ identifier: "9000000000000005", password: "secret" }),
      }),
    );
    assert.equal(credResponse.status, 503);
  } finally {
    if (issuer === undefined) delete process.env.OIDC_ISSUER;
    else process.env.OIDC_ISSUER = issuer;
    if (clientId === undefined) delete process.env.OIDC_CLIENT_ID;
    else process.env.OIDC_CLIENT_ID = clientId;
  }
});

test("beranda memakai hero video MP4 penuh ala Remotiva dan layanan Knowledge Base ala SRIKANDI tanpa 3D", () => {
  const html = renderToStaticMarkup(createElement(Home));
  assert.doesNotMatch(html, /<canvas[^>]*class="school-3d-canvas"/);
  assert.match(html, /<video[^>]*class="remotiva-hero-video"/);
  assert.match(html, /\/media\/sentra-hero\.mp4/);
  assert.match(html, /poster="\/media\/sentra-hero-poster\.jpg"/);
  assert.match(html, /remotiva-summary-grid/);
  assert.match(html, /Dasar Pengetahuan SENTRA/);
  assert.match(html, /Kategori Layanan/);
  assert.match(html, /Persuratan dan Naskah Keluar/);
  assert.match(html, /Keuangan dan Tagihan Siswa/);
  assert.match(html, /Laporan dan Integrasi Humanis/);
  assert.match(html, /Artikel teratas/);
  assert.match(html, /Artikel terbaru/);
  assert.match(html, /Lihat Layanan/);
  assert.match(html, /class="[^"]*workflow-rail/);
});

test("tampilan Kepala Sekolah di SENTRA bersifat hanya baca tanpa formulir transaksi", () => {
  const overview = renderToStaticMarkup(
    createElement(WorkOverview, {
      letters: [
        { id: "a", subject: "Undangan", recipient: "Sekolah", authorId: "p", status: "SUBMITTED" },
      ],
      reports: [
        {
          id: "r",
          authorId: "p",
          version: 1,
          status: "SUBMITTED",
          syncStatus: "SENT",
          summary: { verifiedLetters: 0, submittedLetters: 1 },
        },
      ],
      actorRole: "principal",
    }),
  );
  assert.match(overview, /Mode pengawasan Kepala Sekolah/);

  const finance = renderToStaticMarkup(
    createElement(KeuanganPanel, {
      actor: { subject: "Kepala Sekolah Demo", role: "principal" },
    }),
  );
  assert.match(finance, /Kepala Sekolah/);
  assert.match(finance, /Akses pengawasan keuangan/);
  assert.doesNotMatch(finance, /Buat tagihan/);
  assert.doesNotMatch(finance, /Antrean verifikasi/);
});

test("teks UI publik dan operasional tidak diakhiri titik serta bebas em dash", async () => {
  const pages = [
    renderToStaticMarkup(createElement(Home)),
    renderToStaticMarkup(await Masuk({ searchParams: Promise.resolve({}) })),
    renderToStaticMarkup(
      createElement(WorkOverview, {
        letters: [
          {
            id: "a",
            subject: "Undangan rapat",
            recipient: "Komite sekolah",
            authorId: "p",
            status: "SUBMITTED",
          },
        ],
        reports: [
          {
            id: "r",
            authorId: "p",
            version: 1,
            status: "SUBMITTED",
            syncStatus: "PENDING",
            summary: { verifiedLetters: 0, submittedLetters: 1 },
          },
        ],
      }),
    ),
    renderToStaticMarkup(
      createElement(KeuanganPanel, { actor: { subject: "p", role: "tu_staff" } }),
    ),
  ];

  for (const html of pages) {
    assert.doesNotMatch(html, /[—–]/);
    const textChunks = html
      .replace(/<style[\s\S]*?<\/style>/g, "")
      .replace(/<script[\s\S]*?<\/script>/g, "")
      .split(/<[^>]+>/)
      .map((chunk) => chunk.replace(/\s+/g, " ").trim())
      .filter(Boolean);
    for (const chunk of textChunks) {
      assert.doesNotMatch(chunk, /[A-Za-z0-9)]\.\s*$/, `Teks UI diakhiri titik: "${chunk}"`);
    }
  }
});
