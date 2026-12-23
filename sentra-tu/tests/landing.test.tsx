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
  assert.doesNotMatch(html, /Data contoh|Contoh antrean loket|L-01/);
  assert.doesNotMatch(html, /Hai, aku Sentra!/);
  assert.match(html, /robot-backdrop/);
  assert.doesNotMatch(html, /Robotz|ThreeDee/);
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
    "Pratinjau lokal",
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
  const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  const chrome = readFileSync(new URL("../src/components/site-chrome.tsx", import.meta.url), "utf8");
  const login = renderToStaticMarkup(await Masuk({ searchParams: Promise.resolve({}) }));
  const asset = readFileSync(new URL("../public/logo-tiara-nusa-sticker.png", import.meta.url));
  assert.deepEqual([...asset.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.match(layout, /SiteHeaderChrome/);
  assert.match(chrome, /NavbarLogoSticker/);
  assert.match(login, /src="\/logo-tiara-nusa-sticker\.png"/);
  assert.doesNotMatch(layout, /className="brand-mark"/);
  assert.doesNotMatch(chrome, /className="brand-mark"/);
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
  assert.match(html, /src="\/logo-tiara-nusa-sticker\.png"/);
  assert.match(html, /href="\/surat"/);
  assert.match(html, /href="\/dashboard"/);
  assert.match(html, /href="\/laporan"/);
  assert.match(html, /href="\/keuangan"/);
  assert.match(html, /action="\/api\/auth\/logout"/);
  assert.match(html, /Petugas Demo/);
  assert.match(html, /href="\/arsip"/);
  assert.doesNotMatch(html, /href="\/disposisi"/);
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

test("halaman masuk website bidang hanya menyediakan SSO Humanis, tanpa form kata sandi", async () => {
  const saved = { issuer: process.env.OIDC_ISSUER, client: process.env.OIDC_CLIENT_ID, key: process.env.SESSION_KEY };
  try {
    process.env.OIDC_ISSUER = "http://localhost:3000";
    process.env.OIDC_CLIENT_ID = "sentra-tu";
    process.env.SESSION_KEY = "a".repeat(64);
    const html = renderToStaticMarkup(
      await Masuk({ searchParams: Promise.resolve({ returnTo: "/laporan" }) }),
    );
    assert.match(html, /Masuk ke akun/);
    assert.doesNotMatch(html, /<form/);
    assert.doesNotMatch(html, /name="identifier"|name="password"|type="password"/);
    assert.doesNotMatch(html, /kode verifikasi/i);
    assert.match(html, /sudah dinonaktifkan/);
    assert.match(html, /href="\/api\/auth\/login\?returnTo=%2Flaporan"/);
    assert.match(html, /Masuk lewat Humanis SSO/);
    assert.doesNotMatch(html, /humanis_session/);
    assert.doesNotMatch(html, /[—–]/);

    delete process.env.OIDC_ISSUER;
    const pending = renderToStaticMarkup(await Masuk({ searchParams: Promise.resolve({}) }));
    assert.match(pending, /aria-disabled="true"/);
    assert.match(pending, /tabindex="-1"/i);
  } finally {
    for (const [k, v] of [["OIDC_ISSUER", saved.issuer], ["OIDC_CLIENT_ID", saved.client], ["SESSION_KEY", saved.key]] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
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
    assert.equal(credResponse.status, 410);
    assert.match(String((await credResponse.json()).error), /SSO Humanis/);
  } finally {
    if (issuer === undefined) delete process.env.OIDC_ISSUER;
    else process.env.OIDC_ISSUER = issuer;
    if (clientId === undefined) delete process.env.OIDC_CLIENT_ID;
    else process.env.OIDC_CLIENT_ID = clientId;
  }
});

test("beranda menampilkan 7 tahap alur kerja TU tanpa kata meja, marquee ekosistem, cap TU, latar robot, dan poster robot statis di footer", () => {
  const html = renderToStaticMarkup(createElement(Home));
  for (const expected of [
    "01 / 07",
    'id="tahap-07"',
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
    "Lihat alur kerja",
    "Masuk ke SENTRA",
    "Humanis Insight",
    "E-Raport",
    "RIASEC",
    "E-Point",
    "Tracer Study",
    "Presta",
    "sentra-robot-poster",
    "robot-backdrop",
  ]) {
    assert.ok(html.includes(expected), `Teks atau elemen ${expected} tidak ditemukan`);
  }
  assert.doesNotMatch(html, />[^<]*\bMeja\b|Lihat meja/i);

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

test("footer landing memuat kontak resmi sekolah dan tombol daya berstatus", () => {
  const html = renderToStaticMarkup(createElement(Home));
  assert.ok(html.indexOf('id="ringkasan-akhir"') < html.indexOf("school-footer"));
  for (const href of [
    "tel:+622187916919",
    "https://wa.me/6285182565755",
    "mailto:info@smktiaranusa.sch.id",
    "https://www.smktiaranusa.sch.id/",
    "https://www.instagram.com/smktinus/",
    "https://www.threads.com/@smktinus",
    "https://www.tiktok.com/@smktinus",
    "https://www.youtube.com/@smktiaranusa",
  ]) {
    assert.ok(html.includes(`href="${href}"`), `Tautan ${href} tidak ditemukan`);
  }
  assert.match(html, /SMK Tiara Nusa<\/span>/);
  assert.match(html, /role="switch"[^>]*aria-checked="false"[^>]*aria-label="Mode malam"/);
  assert.match(html, /theme-switch-thumb/);
  // Ponsel: kontak dan media sosial punya ikon, nama tetap ada sebagai teks untuk pembaca layar
  assert.equal((html.match(/class="school-footer-icon"/g) ?? []).length, 9);
  assert.match(html, /school-footer-item is-static" title="Facebook: SMK Tiara Nusa"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.doesNotMatch(html, /facebook\.com/);
});

test("dashboard membedakan sumber gagal dimuat dan menyediakan tombol coba lagi", () => {
  const html = renderToStaticMarkup(
    createElement(WorkOverview, {
      letters: [],
      reports: [],
      sources: { work: "error", dates: "error", finance: "error" },
    }),
  );
  assert.match(html, /Gagal dimuat/);
  assert.match(html, /Coba lagi/);
  assert.match(html, /Daftar pekerjaan gagal dimuat/);
  assert.doesNotMatch(html, /Belum ada pekerjaan tercatat/);
});
