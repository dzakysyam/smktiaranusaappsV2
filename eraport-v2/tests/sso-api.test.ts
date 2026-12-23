/**
 * Uji rute SSO + API dengan IdP tiruan (kunci RSA dibuat saat uji, token ditandatangani lokal).
 * Tidak menyentuh Humanis sungguhan; uji end-to-end dengan IdP asli tetap wajib (lihat README).
 */
import assert from "node:assert/strict";
import { createSign, generateKeyPairSync } from "node:crypto";
import { after, before, beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { pasangStore } from "../src/lib/store";
import { dataDemo } from "./fixtures/data-uji";
import { MemoryStore } from "../src/lib/store/memory";
import { createSessionCookieValue, SESSION_COOKIE_NAME, signPayload } from "../src/lib/session";

const ISSUER = "http://idp.uji";
const ORIGIN = "http://localhost:3304";
process.env.OIDC_ISSUER = ISSUER;
process.env.APP_ORIGIN = ORIGIN;
delete process.env.OIDC_CLIENT_ID;

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...(publicKey.export({ format: "jwk" }) as object), kid: "k1", alg: "RS256", use: "sig" };

function tandatangani(payload: Record<string, unknown>) {
  const h = Buffer.from(JSON.stringify({ alg: "RS256", kid: "k1", typ: "JWT" })).toString("base64url");
  const p = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const s = createSign("RSA-SHA256").update(`${h}.${p}`).sign(privateKey).toString("base64url");
  return `${h}.${p}.${s}`;
}

let klaim: Record<string, unknown> = {};
let tokenDiminta: URLSearchParams | null = null;
const fetchAsli = globalThis.fetch;
before(() => {
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url === `${ISSUER}/api/oidc/jwks`) return Response.json({ keys: [jwk] });
    if (url === `${ISSUER}/api/oidc/token`) {
      tokenDiminta = new URLSearchParams(String(init?.body));
      const now = Math.floor(Date.now() / 1000);
      return Response.json({ id_token: tandatangani({ iss: ISSUER, aud: "eraport-app", exp: now + 300, iat: now, ...klaim }), access_token: "x" });
    }
    return new Response("not found", { status: 404 });
  }) as typeof fetch;
});
after(() => {
  globalThis.fetch = fetchAsli;
});
beforeEach(() => {
  pasangStore(new MemoryStore(dataDemo()));
  delete process.env.ERAPORT_CR003_DISETUJUI;
});

const req = (url: string, init: RequestInit & { cookie?: string } = {}) => {
  const headers = new Headers(init.headers);
  if (init.cookie) headers.set("cookie", init.cookie);
  const { cookie: _c, signal, ...rest } = init;
  void _c;
  return new NextRequest(new URL(url, ORIGIN).toString(), { ...rest, signal: signal ?? undefined, headers });
};
const sesi = (peran: string, extra: Record<string, string> = {}) =>
  `${SESSION_COOKIE_NAME}=${createSessionCookieValue({ sub: `sub-${peran}`, nama: peran, peran: peran as never, ...extra })}`;

async function alurSso(roles: string[], tambahan: Record<string, unknown> = {}, returnTo = "/dasbor") {
  const { GET: login } = await import("../src/app/api/auth/login/route");
  const r1 = await login(req(`/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`));
  assert.equal(r1.status, 307);
  const lokasi = new URL(r1.headers.get("location")!);
  assert.equal(lokasi.origin + lokasi.pathname, `${ISSUER}/api/oidc/authorize`);
  assert.equal(lokasi.searchParams.get("client_id"), "eraport-app");
  assert.equal(lokasi.searchParams.get("redirect_uri"), `${ORIGIN}/api/auth/callback`);
  assert.equal(lokasi.searchParams.get("code_challenge_method"), "S256");
  const flow = /eraport_oidc_flow=([^;]+)/.exec(r1.headers.get("set-cookie") ?? "")![1]!;
  klaim = { sub: "user-1", name: "Pengguna Uji", roles, nonce: lokasi.searchParams.get("nonce"), ...tambahan };
  const { GET: callback } = await import("../src/app/api/auth/callback/route");
  return callback(req(`/api/auth/callback?code=abc&state=${lokasi.searchParams.get("state")}`, { cookie: `eraport_oidc_flow=${flow}` }));
}

describe("SSO Humanis (client eraport-app)", () => {
  it("guru masuk, PKCE verifier dikirim, sesi dibuat, diarahkan ke dasbor", async () => {
    const r = await alurSso(["GURU"], { nip: "demo.guru1" });
    assert.equal(r.status, 307);
    assert.equal(r.headers.get("location"), `${ORIGIN}/dasbor`);
    assert.match(r.headers.get("set-cookie") ?? "", /eraport_session=.+HttpOnly/);
    assert.ok(tokenDiminta?.get("code_verifier"));
    assert.equal(tokenDiminta?.get("client_id"), "eraport-app");
  });
  it("Kepala Sekolah masuk SSO untuk monitoring; Admin/Siswa ditolak sebelum CR-003", async () => {
    const ks = await alurSso(["KEPALA_SEKOLAH", "principal"]);
    assert.equal(ks.status, 307);
    assert.equal(ks.headers.get("location"), `${ORIGIN}/dasbor`);
    assert.match(ks.headers.get("set-cookie") ?? "", /eraport_session=.+HttpOnly/);

    const adminIt = await alurSso(["ADMIN_IT"]);
    assert.equal(adminIt.status, 307);
    assert.equal(adminIt.headers.get("location"), `${ORIGIN}/dasbor`);
    assert.match(adminIt.headers.get("set-cookie") ?? "", /eraport_session=.+HttpOnly/);

    for (const role of [["SISWA"]]) {
      const r = await alurSso(role);
      assert.equal(r.status, 403);
      const html = await r.text();
      assert.match(html, /CR-003/);
      assert.match(html, new RegExp(`href="${ISSUER}/modul"`));
      assert.doesNotMatch(r.headers.get("set-cookie") ?? "", /eraport_session=[^;]/);
    }
  });
  it("setelah CR-003 disetujui siswa masuk ke halaman nilainya sendiri", async () => {
    process.env.ERAPORT_CR003_DISETUJUI = "1";
    const r = await alurSso(["SISWA"], { studentId: "demo.xa01" }, "/dasbor");
    assert.equal(r.headers.get("location"), `${ORIGIN}/saya`);
  });
  it("role tanpa akses eRapor (TU) ditolak", async () => {
    const r = await alurSso(["TATA_USAHA", "tu_staff"]);
    assert.equal(r.status, 403);
  });
  it("state salah atau cookie alur hilang ditolak tanpa loop", async () => {
    const { GET: callback } = await import("../src/app/api/auth/callback/route");
    const flow = signPayload({ verifier: "v", state: "benar", nonce: "n", returnTo: "/dasbor", expires: Date.now() + 1000 });
    const r = await callback(req("/api/auth/callback?code=x&state=salah", { cookie: `eraport_oidc_flow=${flow}` }));
    assert.equal(r.headers.get("location"), `${ORIGIN}/?error=sesi_sso_tidak_valid`);
    const r2 = await callback(req("/api/auth/callback?code=x&state=benar"));
    assert.equal(r2.headers.get("location"), `${ORIGIN}/?error=sesi_sso_tidak_valid`);
  });
  it("returnTo eksternal tidak diikuti", async () => {
    const r = await alurSso(["GURU"], {}, "//jahat.example/x");
    assert.equal(r.headers.get("location"), `${ORIGIN}/dasbor`);
  });
  it("logout hanya dari asal yang sama dan mengakhiri sesi IdP", async () => {
    const { POST } = await import("../src/app/api/auth/logout/route");
    const asing = await POST(req("/api/auth/logout", { method: "POST", headers: { origin: "http://jahat.example" } }));
    assert.equal(asing.status, 403);
    const ok = await POST(req("/api/auth/logout", { method: "POST", headers: { origin: ORIGIN } }));
    assert.equal(ok.status, 303);
    assert.match(ok.headers.get("location")!, /^http:\/\/idp\.uji\/api\/oidc\/logout\?post_logout_redirect_uri=/);
    assert.match(ok.headers.get("set-cookie")!, /eraport_session=; Path=\/; Max-Age=0/);
  });
});

describe("API memeriksa akses di backend", () => {
  it("tanpa sesi atau sesi kedaluwarsa: 401", async () => {
    const { GET } = await import("../src/app/api/v1/ringkasan/route");
    assert.equal((await GET(req("/api/v1/ringkasan"))).status, 401);
    const kadaluarsa = signPayload({ sub: "x", nama: "x", peran: "GURU", exp: Math.floor(Date.now() / 1000) - 5 });
    assert.equal((await GET(req("/api/v1/ringkasan", { cookie: `${SESSION_COOKIE_NAME}=${kadaluarsa}` }))).status, 401);
    const tokenGuru = sesi("GURU");
    const dipalsukan = tokenGuru.slice(0, -1) + (tokenGuru.endsWith("A") ? "B" : "A");
    assert.equal((await GET(req("/api/v1/ringkasan", { cookie: dipalsukan }))).status, 401);
  });
  it("sesi Kepala Sekolah dan Admin IT diizinkan API sesuai CR-003 diperbarui", async () => {
    const { GET } = await import("../src/app/api/v1/ringkasan/route");
    const ks = await GET(req("/api/v1/ringkasan", { cookie: sesi("KEPALA_SEKOLAH") }));
    assert.equal(ks.status, 200);
    assert.ok("capaian" in (await ks.json()));
    const r = await GET(req("/api/v1/ringkasan", { cookie: sesi("ADMIN_IT") }));
    assert.equal(r.status, 200);
    assert.ok("capaian" in (await r.json()));
  });
  it("siswa tidak bisa membuka daftar bawah ambang atau tindak lanjut", async () => {
    process.env.ERAPORT_CR003_DISETUJUI = "1";
    const { GET: bawah } = await import("../src/app/api/v1/bawah-ambang/route");
    const { GET: tl } = await import("../src/app/api/v1/tindak-lanjut/route");
    const c = sesi("SISWA", { nis: "demo.xa01" });
    assert.equal((await bawah(req("/api/v1/bawah-ambang", { cookie: c }))).status, 403);
    assert.equal((await tl(req("/api/v1/tindak-lanjut", { cookie: c }))).status, 403);
  });
  it("klasemen siswa tanpa daftar lengkap dan menolak gabung lintas jurusan; ETag menghasilkan 304 bila tidak berubah", async () => {
    process.env.ERAPORT_CR003_DISETUJUI = "1";
    const { GET } = await import("../src/app/api/v1/klasemen/route");
    const c = sesi("SISWA", { nis: "demo.xa01" });
    const ditolak = await GET(req("/api/v1/klasemen?cakupan=semua", { cookie: c }));
    assert.equal(ditolak.status, 400);
    const r = await GET(req("/api/v1/klasemen?cakupan=program", { cookie: c }));
    assert.equal(r.status, 200);
    const body = await r.json();
    assert.equal(body.daftar, null);
    assert.equal(body.podium.length, 0);
    assert.equal(body.rumus.resmi, false);
    const etag = r.headers.get("etag")!;
    const r2 = await GET(req("/api/v1/klasemen?cakupan=program", { cookie: c, headers: { "if-none-match": etag } }));
    assert.equal(r2.status, 304);
  });
  it("perubahan data dari asal asing ditolak (CSRF)", async () => {
    const { POST } = await import("../src/app/api/v1/nilai/route");
    const r = await POST(req("/api/v1/nilai", { method: "POST", cookie: sesi("GURU", { nip: "demo.guru1" }), headers: { origin: "http://jahat.example", "content-type": "application/json" }, body: "{}" }));
    assert.equal(r.status, 403);
  });
  it("guru menyimpan nilai lewat API; klasemen wali berubah versi", async () => {
    const { POST } = await import("../src/app/api/v1/nilai/route");
    const { GET } = await import("../src/app/api/v1/klasemen/route");
    const wali = sesi("GURU", { nip: "demo.guru1" });
    const v1 = (await (await GET(req("/api/v1/klasemen", { cookie: wali }))).json()).versi;
    const r = await POST(req("/api/v1/nilai", {
      method: "POST",
      cookie: wali,
      headers: { origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ mapelId: "m-pai", kelasId: "k-xa", status: "FINAL", entri: [{ siswaId: "s-k-xa-02", nilaiAkhir: 100 }] }),
    }));
    assert.equal(r.status, 200);
    const v2 = (await (await GET(req("/api/v1/klasemen", { cookie: wali }))).json()).versi;
    assert.notEqual(v1, v2);
  });
  it("kalender menolak bulan tidak sah", async () => {
    const { GET } = await import("../src/app/api/v1/kalender/route");
    assert.equal((await GET(req("/api/v1/kalender?tahun=2026&bulan=13", { cookie: sesi("BK") }))).status, 400);
    assert.equal((await GET(req("/api/v1/kalender?tahun=2026&bulan=12", { cookie: sesi("BK") }))).status, 200);
  });
});

describe("foto profil (lanyard pojok kanan atas)", () => {
  const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==", "base64");
  it("unggah, ambil, dan hapus foto; tanpa sesi 401; asal asing 403; bukan gambar 415", async () => {
    const { GET: profil } = await import("../src/app/api/v1/profil/route");
    const foto = await import("../src/app/api/v1/profil/foto/route");
    const c = sesi("GURU", { nip: "demo.guru1" });
    assert.equal((await profil(req("/api/v1/profil"))).status, 401);
    assert.equal((await (await profil(req("/api/v1/profil", { cookie: c }))).json()).photoVersion, null);
    assert.equal((await foto.PUT(req("/api/v1/profil/foto", { method: "PUT", cookie: c, headers: { origin: "http://jahat.example", "content-type": "image/png" }, body: PNG }))).status, 403);
    assert.equal((await foto.PUT(req("/api/v1/profil/foto", { method: "PUT", cookie: c, headers: { origin: ORIGIN, "content-type": "image/png" }, body: Buffer.from("bukan gambar") }))).status, 415);
    const r = await foto.PUT(req("/api/v1/profil/foto", { method: "PUT", cookie: c, headers: { origin: ORIGIN, "content-type": "image/png" }, body: PNG }));
    assert.equal(r.status, 200);
    const versi = (await r.json()).photoVersion;
    assert.equal(typeof versi, "number");
    const g = await foto.GET(req(`/api/v1/profil/foto?v=${versi}`, { cookie: c }));
    assert.equal(g.status, 200);
    assert.equal(g.headers.get("content-type"), "image/png");
    assert.equal((await profil(req("/api/v1/profil", { cookie: c }))).status, 200);
    assert.equal((await foto.DELETE(req("/api/v1/profil/foto", { method: "DELETE", cookie: c, headers: { origin: ORIGIN } }))).status, 200);
    assert.equal((await foto.GET(req("/api/v1/profil/foto", { cookie: c }))).status, 404);
  });
});
