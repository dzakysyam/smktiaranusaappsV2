import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { NextRequest } from "next/server";
import { parseSessionDetail, seal } from "../src/lib/auth";
import { MemoryPhotoStore, PHOTO_MAX_BYTES, assertSsoSession, sniffPhoto, validatePhoto } from "../src/lib/profile-photo";
import { GET as profileGet } from "../src/app/api/profil/route";
import { DELETE as photoDelete, GET as photoGet, PUT as photoPut } from "../src/app/api/profil/foto/route";
import { DomainError } from "../src/lib/workflow";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50]);
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

function withKey<T>(fn: () => Promise<T> | T) {
  const prev = process.env.SESSION_KEY;
  process.env.SESSION_KEY = randomBytes(32).toString("hex");
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      if (prev === undefined) delete process.env.SESSION_KEY;
      else process.env.SESSION_KEY = prev;
    });
}

const actor = { subject: "humanis-sub-uji-01", role: "tu_staff" as const, displayName: "Petugas Uji" };
const cookieFor = (auth?: "sso") => seal({ actor, expires: Date.now() + 60_000, ...(auth ? { auth } : {}) });

function req(url: string, init: { method?: string; cookie?: string; body?: Uint8Array; origin?: string; type?: string } = {}) {
  const headers: Record<string, string> = {};
  if (init.cookie) headers.cookie = `tu_session=${init.cookie}`;
  if (init.origin !== undefined) headers.origin = init.origin;
  if (init.type) headers["content-type"] = init.type;
  return new NextRequest(url, { method: init.method ?? "GET", headers, body: init.body as BodyInit | undefined });
}

test("foto profil: jenis berkas dibaca dari byte awal, bukan nama atau header", () => {
  assert.equal(sniffPhoto(JPEG), "image/jpeg");
  assert.equal(sniffPhoto(PNG), "image/png");
  assert.equal(sniffPhoto(WEBP), "image/webp");
  assert.equal(sniffPhoto(SVG), null);
  assert.equal(sniffPhoto(new Uint8Array()), null);
  assert.equal(validatePhoto(WEBP), "image/webp");
  assert.throws(() => validatePhoto(new Uint8Array()), (e: unknown) => e instanceof DomainError && e.status === 400);
  assert.throws(() => validatePhoto(SVG), (e: unknown) => e instanceof DomainError && e.status === 415);
  const big = new Uint8Array(PHOTO_MAX_BYTES + 1);
  big.set(JPEG);
  assert.throws(() => validatePhoto(big), (e: unknown) => e instanceof DomainError && e.status === 413);
});

test("foto profil: hanya sesi SSO yang boleh mengubah, dan simpanan per subjek", async () => {
  assert.throws(() => assertSsoSession(false), (e: unknown) => e instanceof DomainError && e.status === 403);
  assert.doesNotThrow(() => assertSsoSession(true));
  const store = new MemoryPhotoStore();
  await store.put("a", "image/webp", WEBP);
  assert.equal((await store.get("a"))?.mime, "image/webp");
  assert.equal(await store.get("b"), null);
  assert.ok((await store.meta("a"))?.updatedAt instanceof Date);
  await store.remove("a");
  assert.equal(await store.meta("a"), null);
});

test("sesi dari callback OIDC bertanda SSO; sesi lama tanpa tanda tetap dibaca tetapi bukan SSO", () =>
  withKey(() => {
    assert.deepEqual(parseSessionDetail(cookieFor("sso"))?.sso, true);
    assert.deepEqual(parseSessionDetail(cookieFor())?.sso, false);
    assert.equal(parseSessionDetail(undefined), null);
  }));

test("API profil: tanpa sesi 401, sesi non-SSO 403 saat mengubah, berkas palsu 415, origin asing 403", () =>
  withKey(async () => {
    const base = "http://localhost:3100";
    assert.equal((await profileGet(req(`${base}/api/profil`))).status, 401);
    assert.equal((await photoGet(req(`${base}/api/profil/foto`))).status, 401);

    const ssoProfile = await profileGet(req(`${base}/api/profil`, { cookie: cookieFor("sso") }));
    assert.equal(ssoProfile.status, 200);
    const body = await ssoProfile.json();
    assert.equal(body.sso, true);
    assert.equal(body.photoVersion, null);

    const legacy = await profileGet(req(`${base}/api/profil`, { cookie: cookieFor() }));
    assert.equal((await legacy.json()).sso, false);

    const nonSso = await photoPut(req(`${base}/api/profil/foto`, { method: "PUT", cookie: cookieFor(), origin: base, body: WEBP, type: "image/webp" }));
    assert.equal(nonSso.status, 403);
    assert.match((await nonSso.json()).error, /SSO Humanis/);

    const nonSsoDelete = await photoDelete(req(`${base}/api/profil/foto`, { method: "DELETE", cookie: cookieFor(), origin: base }));
    assert.equal(nonSsoDelete.status, 403);

    const fake = await photoPut(req(`${base}/api/profil/foto`, { method: "PUT", cookie: cookieFor("sso"), origin: base, body: SVG, type: "image/png" }));
    assert.equal(fake.status, 415);

    const foreign = await photoPut(req(`${base}/api/profil/foto`, { method: "PUT", cookie: cookieFor("sso"), origin: "https://contoh-asing.test", body: WEBP, type: "image/webp" }));
    assert.equal(foreign.status, 403);

    const noOrigin = await photoPut(req(`${base}/api/profil/foto`, { method: "PUT", cookie: cookieFor("sso"), body: WEBP, type: "image/webp" }));
    assert.equal(noOrigin.status, 403);
  }));
