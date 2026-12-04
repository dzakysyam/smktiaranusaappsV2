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
import NotFound from "../src/app/not-found";
import { SentraRobotPoster } from "../src/components/robot/SentraRobotPoster";
import { matchAvailableClipName } from "../src/components/robot/robot-types";

test("beranda publik mengenalkan SENTRA dan menyediakan jalan masuk terpusat", () => {
  const html = renderToStaticMarkup(createElement(Home));
  assert.match(html, /Tata Usaha SMK Tiara Nusa One/);
  assert.match(html, /Ruang kerja Tata Usaha/);
  assert.match(html, /Kelola data murid, pembayaran, dan laporan sekolah\./);
  assert.match(html, /Masuk ke SENTRA/);
  assert.match(html, /Lihat alur kerja/);
  assert.match(html, /Alur kerja Tata Usaha/);
  assert.match(html, /Data contoh/);
  assert.match(html, /href="\/masuk"/);
  assert.match(html, /href="#perjalanan"/);
  assert.doesNotMatch(html, /00 \//);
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
    "Pratinjau data demo",
    "Surat keluar",
    "Laporan",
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
  assert.ok(html.indexOf('id="perjalanan"') < html.indexOf('id="ringkasan-akhir"'));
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

test("judul beranda memakai copy baru tanpa slogan lama atau prefix 00 /", () => {
  const html = renderToStaticMarkup(createElement(Home));
  assert.doesNotMatch(html, /Pekerjaan tertata\./);
  assert.doesNotMatch(html, /00 \//);
  assert.match(html, /Ruang kerja Tata Usaha/);
  assert.match(html, /Alur kerja Tata Usaha/);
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
  assert.match(html, /Masuk ke akun/);
  assert.match(html, /<form[^>]*class="srikandi-form"/);
  assert.match(html, /name="identifier"/);
  assert.match(html, /name="password"/);
  assert.match(html, /Lihat Kata Sandi/);
  assert.match(html, /Ketik kode verifikasi/);
  assert.match(html, />Masuk</);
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
    assert.match(html, /Lihat pratinjau lokal/);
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

test("beranda menampilkan 7 meja alur kerja TU, marquee ekosistem, cap TU, papan Data contoh, dan fallback robot statis", () => {
  const html = renderToStaticMarkup(createElement(Home));
  for (const expected of [
    "Meja 01 / 07",
    "Meja 07 / 07",
    "Data murid",
    "Tarif",
    "Tagihan",
    "Loket pembayaran",
    "Tunggakan",
    "Laporan",
    "Kepala Sekolah",
    "Diterima",
    "Lunas",
    "Tepat waktu",
    "Data contoh",
    "Lihat alur kerja",
    "Masuk ke SENTRA",
    "Humanis Insight",
    "E-Raport",
    "RIASEC",
    "E-Point",
    "Tracer Study",
    "Presta",
    "sentra-robot-poster",
  ]) {
    assert.ok(html.includes(expected), `Teks atau elemen ${expected} tidak ditemukan`);
  }
  assert.doesNotMatch(html, /\/media\/sentra-hero\.mp4/);
  assert.doesNotMatch(html, /[—–]/);
});

test("halaman 404 dan poster robot statis merender tanpa em dash serta pemetaan klip tidak mengarang nama", () => {
  const notFoundHtml = renderToStaticMarkup(createElement(NotFound));
  assert.match(notFoundHtml, /Halaman tidak ditemukan/);
  assert.match(notFoundHtml, /sentra-robot-poster/);
  assert.doesNotMatch(notFoundHtml, /[—–]/);

  const posterHtml = renderToStaticMarkup(
    createElement(SentraRobotPoster, { expression: "celebrate", stamp: "Tepat waktu", staticOnly: true }),
  );
  assert.match(posterHtml, /Tepat waktu/);
  assert.equal(matchAvailableClipName([], "wave"), null);
  assert.equal(matchAvailableClipName(["Robot_Idle", "Robot_WaveHand"], "wave"), "Robot_WaveHand");
  assert.equal(matchAvailableClipName(["Robot_Idle"], "think"), "Robot_Idle");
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

test("teks UI publik dan operasional bebas em dash serta label operasional tidak diakhiri titik", async () => {
  const homeHtml = renderToStaticMarkup(createElement(Home));
  assert.doesNotMatch(homeHtml, /[—–]/);

  const operationalPages = [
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

  for (const html of operationalPages) {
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
