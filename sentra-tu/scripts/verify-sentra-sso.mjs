// E2E lokal SENTRA-TU: Humanis OIDC SSO + RBAC server-side + pemisahan tugas.
// Pemakaian (PowerShell atau bash):
//   node scripts/verify-sentra-sso.mjs
// Prasyarat: Humanis http://localhost:3000 dan SENTRA http://localhost:3100 berjalan,
// migrasi 20261202000000_staff_assignment sudah dijalankan dan seed demo terpasang.
// Kata sandi akun demo sintetis dibaca dari HUMANIS_DEMO_PASSWORD atau dari source demo
// Humanis (HUMANIS_DEMO_SOURCE). Nilainya tidak pernah dicetak. Token tidak disimpan ke file.
import { readFileSync } from "node:fs";

const HUMANIS = process.env.HUMANIS_URL ?? "http://localhost:3000";
const SENTRA = process.env.SENTRA_URL ?? "http://localhost:3100";
const PROD_HOST = "smktiaranusa.sch.id";
const SESSION = "tu_session";
const FAKE_ID = "00000000-0000-4000-8000-000000000000";

const USERS = {
  TATA_USAHA: "9000000000000005",
  TU_PENUGASAN_VERIFIKATOR: "9000000000000006",
  KEPALA_SEKOLAH: "9000000000000001",
  ADMIN: "9000000000000002",
  GURU: "9000000000000004",
  BK: "9000000000000003",
  SISWA: "9000000001",
};

function demoPassword() {
  if (process.env.HUMANIS_DEMO_PASSWORD) return process.env.HUMANIS_DEMO_PASSWORD;
  const src = process.env.HUMANIS_DEMO_SOURCE;
  if (!src) throw new Error("Set HUMANIS_DEMO_PASSWORD atau HUMANIS_DEMO_SOURCE");
  const m = readFileSync(src, "utf8").match(/DEMO_SSO_PASSWORD\s*=\s*'([^']+)'/);
  if (!m) throw new Error("Konstanta DEMO_SSO_PASSWORD tidak ditemukan");
  return m[1];
}

class Jar {
  constructor() { this.byHost = new Map(); }
  store(url, res) {
    const host = new URL(url).host;
    const map = this.byHost.get(host) ?? new Map();
    for (const raw of res.headers.getSetCookie()) {
      const [pair, ...attrs] = raw.split(";");
      const i = pair.indexOf("=");
      const name = pair.slice(0, i).trim();
      const value = pair.slice(i + 1).trim();
      const expired = attrs.some((a) => /max-age=0\b/i.test(a) || /expires=thu, 01 jan 1970/i.test(a));
      if (!value || expired) map.delete(name); else map.set(name, value);
    }
    this.byHost.set(host, map);
  }
  header(url) {
    const map = this.byHost.get(new URL(url).host);
    return map ? [...map].map(([k, v]) => `${k}=${v}`).join("; ") : "";
  }
  has(url, name) { return this.byHost.get(new URL(url).host)?.has(name) ?? false; }
}

const visited = [];
async function req(jar, url, init = {}) {
  const headers = new Headers(init.headers ?? {});
  const c = jar.header(url);
  if (c && !headers.has("cookie")) headers.set("cookie", c);
  const res = await fetch(url, { ...init, headers, redirect: "manual" });
  jar.store(url, res);
  visited.push(url);
  return res;
}
async function follow(jar, url, init = {}, max = 12) {
  let cur = url;
  let res = await req(jar, cur, init);
  for (let i = 0; i < max && res.status >= 300 && res.status < 400; i += 1) {
    cur = new URL(res.headers.get("location"), cur).toString();
    if (cur.includes(PROD_HOST)) throw new Error(`Redirect ke produksi: ${cur}`);
    res = await req(jar, cur, { headers: init.headers });
  }
  return { res, url: cur };
}
async function humanisLogin(jar, identifier, password) {
  const r = await req(jar, `${HUMANIS}/api/v1/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: HUMANIS },
    body: JSON.stringify({ identifier, password }),
  });
  return r.status;
}
/** Halaman App Router dapat membalas 307 atau 200 berisi NEXT_REDIRECT (streaming). */
async function pageRedirectTarget(res) {
  if (res.status >= 300 && res.status < 400) return res.headers.get("location") ?? "";
  const body = await res.text();
  const m = body.match(/NEXT_REDIRECT;[a-z]+;([^;"\\]+);30[78]/);
  return m ? m[1] : "";
}

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  [${detail}]` : ""}`);
}
function skip(name, reason) {
  console.log(`SKIP  ${name}  [${reason}]`);
}
const post = (jar, path, body, origin = SENTRA) =>
  req(jar, `${SENTRA}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify(body ?? {}),
  });

async function ssoInto(role, returnTo = "/dashboard") {
  const jar = new Jar();
  const ls = await humanisLogin(jar, USERS[role], PASSWORD);
  if (ls !== 200) return { jar, loginStatus: ls };
  const { res, url } = await follow(jar, `${SENTRA}/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`, {
    headers: { accept: "text/html" },
  });
  return { jar, loginStatus: ls, res, url };
}

const PASSWORD = demoPassword();

async function main() {
  // 1. Tanpa sesi
  {
    const jar = new Jar();
    const page = await req(jar, `${SENTRA}/dashboard`);
    const target = await pageRedirectTarget(page);
    check("/dashboard tanpa sesi diarahkan ke /masuk?returnTo=/dashboard", target === "/masuk?returnTo=%2Fdashboard", target);
    const masterAnon = await req(jar, `${SENTRA}/master`);
    const masterTarget = await pageRedirectTarget(masterAnon);
    check("/master tanpa sesi diarahkan ke /masuk?returnTo=/master", masterTarget === "/masuk?returnTo=%2Fmaster", masterTarget);
    const login = await req(jar, `${SENTRA}/api/auth/login?returnTo=%2Fdashboard`);
    const az = login.headers.get("location") ?? "";
    check("Tombol SSO memulai OIDC ke Humanis /api/oidc/authorize dengan PKCE S256", az.startsWith(`${HUMANIS}/api/oidc/authorize`) && az.includes("code_challenge_method=S256"), `${login.status}`);
    check("Authorize URL tidak membawa role atau token di query", !/[?&](role|roles|access_token|id_token)=/.test(az));
    const noSession = await follow(jar, az);
    check("Tanpa sesi Humanis, authorize diarahkan ke halaman masuk Humanis", noSession.url.startsWith(`${HUMANIS}/masuk`) || noSession.url.startsWith(`${HUMANIS}/login`), noSession.url.slice(0, 80));
    for (const p of ["/api/letters", "/api/reports", "/api/finance/payments", "/api/finance/reports?scope=monthly&year=2026", "/api/finance/charges?studentRef=S1"]) {
      const r = await req(jar, `${SENTRA}${p}`);
      check(`API ${p.split("?")[0]} tanpa sesi 401`, r.status === 401, `${r.status}`);
    }
    const forged = await req(new Jar(), `${SENTRA}/api/letters`, { headers: { cookie: `${SESSION}=bukan.token.asli` } });
    check("Cookie tu_session palsu ditolak 401", forged.status === 401, `${forged.status}`);
  }

  // 2. Login Humanis sekali lalu kembali ke /dashboard tanpa password ulang
  {
    const { jar, res, url, loginStatus } = await ssoInto("TATA_USAHA", "/dashboard");
    check("[TATA_USAHA] login Humanis", loginStatus === 200, `${loginStatus}`);
    check("[TATA_USAHA] SSO tanpa password ulang kembali ke /dashboard", res?.status === 200 && url === `${SENTRA}/dashboard` && jar.has(SENTRA, SESSION), `${res?.status} ${url}`);
    check("[TATA_USAHA] GET /api/letters 200", (await req(jar, `${SENTRA}/api/letters`)).status === 200);
    const ver = await post(jar, `/api/finance/payments/${FAKE_ID}/verify`, {});
    check("[TATA_USAHA tanpa penugasan] verifikasi pembayaran ditolak 403", ver.status === 403, `${ver.status}`);
    const queue = await req(jar, `${SENTRA}/api/finance/payments`);
    check("[TATA_USAHA tanpa penugasan] antrean verifikasi ditolak 403", queue.status === 403, `${queue.status}`);
    const assignPost = await post(jar, "/api/master/assignments", { subjectNip: "9000000000000099" });
    check("[TATA_USAHA / Staff TU] tidak bisa mengubah penugasan Kepala TU (403)", assignPost.status === 403, `${assignPost.status}`);
    check("[TATA_USAHA / Staff TU] GET /murid 200", (await req(jar, `${SENTRA}/murid`)).status === 200);
    check("[TATA_USAHA / Staff TU] GET /tunggakan 200", (await req(jar, `${SENTRA}/tunggakan`)).status === 200);
    const staffPeng = await req(jar, `${SENTRA}/pengaturan`);
    const staffPengTarget = await pageRedirectTarget(staffPeng);
    check("[TATA_USAHA / Staff TU] /pengaturan dialihkan ke /dashboard", staffPengTarget === "/dashboard", staffPengTarget);
    const staffTariff = await post(jar, "/api/tariffs", { jenis: "SPP", angkatan: 2026, tingkat: 10, tahunAjaran: "2026/2027", nominal: 250000 });
    check("[TATA_USAHA / Staff TU] POST /api/tariffs ditolak 403", staffTariff.status === 403, `${staffTariff.status}`);
    const staffVoid = await post(jar, `/api/loket/payments/${FAKE_ID}/void`, { reason: "uji coba" });
    check("[TATA_USAHA / Staff TU] POST /api/loket/payments/[id]/void ditolak 403", staffVoid.status === 403, `${staffVoid.status}`);
    const staffMonthly = await post(jar, "/api/reports/finance-monthly", { month: "2026-07" });
    check("[TATA_USAHA / Staff TU] POST /api/reports/finance-monthly ditolak 403", staffMonthly.status === 403, `${staffMonthly.status}`);
    const evil = await post(jar, "/api/letters", { subject: "x", recipient: "y" }, "http://evil.example");
    check("[TATA_USAHA] mutasi dari origin asing ditolak 403", evil.status === 403, `${evil.status}`);
    const noOrigin = await req(jar, `${SENTRA}/api/letters`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    check("[TATA_USAHA] mutasi tanpa header Origin ditolak 403", noOrigin.status === 403, `${noOrigin.status}`);

    // Logout: SENTRA -> Humanis end-session -> kembali ke SENTRA
    const out = await post(jar, "/api/auth/logout", null);
    const loc = out.headers.get("location") ?? "";
    const plr = new URL(loc, SENTRA).searchParams.get("post_logout_redirect_uri");
    check("[TATA_USAHA] logout 303 ke Humanis /api/oidc/logout", out.status === 303 && loc.startsWith(`${HUMANIS}/api/oidc/logout`), `${out.status}`);
    check("[TATA_USAHA] post_logout_redirect_uri persis http://localhost:3100/", plr === `${SENTRA}/`, plr ?? "");
    check("[TATA_USAHA] cookie tu_session dihapus", !jar.has(SENTRA, SESSION));
    const end = await req(jar, loc);
    const back = end.headers.get("location") ?? "";
    check("[TATA_USAHA] end-session Humanis kembali ke SENTRA", back === `${SENTRA}/`, `${end.status} ${back}`);
    const after = await follow(jar, `${SENTRA}/api/auth/login?returnTo=%2Fdashboard`, { headers: { accept: "text/html" } });
    check("[TATA_USAHA] setelah logout, SSO meminta login Humanis lagi", after.url.startsWith(`${HUMANIS}/masuk`) || after.url.startsWith(`${HUMANIS}/login`), after.url.slice(0, 80));
    check("[TATA_USAHA] API setelah logout 401", (await req(jar, `${SENTRA}/api/letters`)).status === 401);
  }

  // 3. Kepala TU (tu_head) hanya lewat penugasan SENTRA
  {
    const { jar, res, url } = await ssoInto("TU_PENUGASAN_VERIFIKATOR", "/keuangan");
    check("[TU + penugasan tu_head / Kepala TU] SSO masuk /keuangan", res?.status === 200 && url === `${SENTRA}/keuangan`, `${res?.status} ${url}`);
    const queue = await req(jar, `${SENTRA}/api/finance/payments`);
    check("[TU + penugasan tu_head / Kepala TU] antrean verifikasi 200", queue.status === 200, `${queue.status}`);
    const rec = await post(jar, "/api/finance/payments", { chargeId: FAKE_ID, amount: 1, reference: "E2E-X" });
    check("[TU + penugasan tu_head / Kepala TU] route lama pembayaran ditolak untuk kepala TU (403)", rec.status === 403, `${rec.status}`);
    const headMaster = await req(jar, `${SENTRA}/master`);
    check("[TU + penugasan tu_head / Kepala TU] GET /master berhasil (200)", headMaster.status === 200, `${headMaster.status}`);
    check("[TU + penugasan tu_head / Kepala TU] GET /murid 200", (await req(jar, `${SENTRA}/murid`)).status === 200);
    check("[TU + penugasan tu_head / Kepala TU] GET /tunggakan 200", (await req(jar, `${SENTRA}/tunggakan`)).status === 200);
    check("[TU + penugasan tu_head / Kepala TU] GET /pengaturan 200", (await req(jar, `${SENTRA}/pengaturan`)).status === 200);
    const queueBody = queue.status === 200 ? await queue.json() : [];
    const own = Array.isArray(queueBody) ? queueBody.find((p) => p.recordedBy === `humanis:nip:${USERS.TU_PENUGASAN_VERIFIKATOR}`) : null;
    if (own) {
      const self = await post(jar, `/api/finance/payments/${own.id}/verify`, {});
      if (self.status === 503) skip("Pencatat memverifikasi pembayarannya sendiri", "FINANCE_MANUAL_ENTRY_ENABLED belum aktif di server; dicakup tes route");
      else check("Pencatat memverifikasi pembayarannya sendiri ditolak 403", self.status === 403, `${self.status}`);
    } else {
      skip("Pencatat memverifikasi pembayarannya sendiri (live)", "tidak ada pembayaran PENDING milik akun ini; dicakup tes route finance-route.test.ts");
    }
  }

  // 4. Kepala Sekolah dan Admin
  {
    const ks = await ssoInto("KEPALA_SEKOLAH", "/dashboard");
    check("[KEPALA_SEKOLAH] SSO masuk /dashboard", ks.res?.status === 200 && ks.url === `${SENTRA}/dashboard`, `${ks.res?.status} ${ks.url}`);
    check("[KEPALA_SEKOLAH] rekap keuangan 200", (await req(ks.jar, `${SENTRA}/api/finance/reports?scope=monthly&year=2026`)).status === 200);
    const ksVer = await post(ks.jar, `/api/finance/payments/${FAKE_ID}/verify`, {});
    check("[KEPALA_SEKOLAH] verifikasi pembayaran ditolak 403", ksVer.status === 403, `${ksVer.status}`);
    const ksLetter = await post(ks.jar, "/api/letters", { subject: "x", recipient: "y" });
    check("[KEPALA_SEKOLAH] membuat surat ditolak 403", ksLetter.status === 403, `${ksLetter.status}`);

    const ad = await ssoInto("ADMIN", "/dashboard");
    check("[ADMIN] SSO berhasil membuat sesi SENTRA", ad.jar.has(SENTRA, SESSION), `${ad.res?.status} ${ad.url}`);
    const adDash = await req(ad.jar, `${SENTRA}/dashboard`);
    const adTarget = await pageRedirectTarget(adDash);
    check("[ADMIN] /dashboard ruang kerja TU dialihkan ke /master", adTarget === "/master", adTarget);
    const adMaster = await req(ad.jar, `${SENTRA}/master`);
    check("[ADMIN] GET /master berhasil (200)", adMaster.status === 200, `${adMaster.status}`);
    for (const p of ["/api/letters", "/api/reports", "/api/finance/reports?scope=monthly&year=2026", "/api/finance/payments"]) {
      const r = await req(ad.jar, `${SENTRA}${p}`);
      check(`[ADMIN] ${p.split("?")[0]} ditolak 403 (hanya master data)`, r.status === 403, `${r.status}`);
    }
    const adVer = await post(ad.jar, `/api/finance/payments/${FAKE_ID}/verify`, {});
    check("[ADMIN] verifikasi pembayaran ditolak 403", adVer.status === 403, `${adVer.status}`);
  }

  // 5. Role ditolak
  for (const role of ["GURU", "BK", "SISWA"]) {
    const { jar, res, url, loginStatus } = await ssoInto(role, "/dashboard");
    if (loginStatus !== 200) { check(`[${role}] login Humanis`, false, `${loginStatus}`); continue; }
    check(`[${role}] ditolak 403 oleh backend SENTRA`, res?.status === 403 && url.startsWith(`${SENTRA}/api/auth/callback`), `${res?.status}`);
    check(`[${role}] tidak mendapat cookie tu_session`, !jar.has(SENTRA, SESSION));
    check(`[${role}] API tetap 401`, (await req(jar, `${SENTRA}/api/letters`)).status === 401);
  }

  check("Tidak ada request ke domain produksi", !visited.some((u) => u.includes(PROD_HOST)));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\nTotal ${results.length}, lulus ${results.length - failed}, gagal ${failed}`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error("ERROR", e.message); process.exit(2); });
