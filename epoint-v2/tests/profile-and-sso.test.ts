import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SESSION_COOKIE_NAME, createSessionCookieValue, parseSessionCookieValue } from "../src/lib/session";
import { sniffPhoto, validatePhoto, assertSsoSession, PhotoError } from "../src/lib/profile-photo";
import { GET as getProfile } from "../src/app/api/v1/profil/route";
import { PUT as putPhoto, DELETE as deletePhoto } from "../src/app/api/v1/profil/foto/route";

const ORIGIN = "http://localhost:3202";
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50]);
const cookie = (sso: boolean) =>
  `${SESSION_COOKIE_NAME}=${createSessionCookieValue({ sub: "sso-sub-guru-01", name: "Guru Uji", role: "GURU", ...(sso ? { auth: "sso" as const } : {}) })}`;

describe("E-Point: sesi SSO dan foto profil", () => {
  it("sesi dari callback bertanda SSO dan tanda itu bertahan setelah dibaca ulang", () => {
    const v = createSessionCookieValue({ sub: "x", name: "Guru", role: "GURU", auth: "sso" });
    assert.equal(parseSessionCookieValue(v)?.auth, "sso");
    assert.equal(parseSessionCookieValue(createSessionCookieValue({ sub: "x", name: "Guru", role: "GURU" }))?.auth, undefined);
  });

  it("validasi foto membaca byte awal dan menolak sesi non-SSO", () => {
    assert.equal(sniffPhoto(WEBP), "image/webp");
    assert.throws(() => validatePhoto(new TextEncoder().encode("<svg/>")), (e: unknown) => e instanceof PhotoError && e.status === 415);
    assert.throws(() => assertSsoSession(false), (e: unknown) => e instanceof PhotoError && e.status === 403);
  });

  it("API: tanpa sesi 401, non-SSO 403, origin asing 403", async () => {
    assert.equal((await getProfile(new Request(`${ORIGIN}/api/v1/profil`))).status, 401);
    const nonSso = await putPhoto(new Request(`${ORIGIN}/api/v1/profil/foto`, { method: "PUT", headers: { cookie: cookie(false), origin: ORIGIN }, body: WEBP }));
    assert.equal(nonSso.status, 403);
    const del = await deletePhoto(new Request(`${ORIGIN}/api/v1/profil/foto`, { method: "DELETE", headers: { cookie: cookie(false), origin: ORIGIN } }));
    assert.equal(del.status, 403);
    const foreign = await putPhoto(new Request(`${ORIGIN}/api/v1/profil/foto`, { method: "PUT", headers: { cookie: cookie(true), origin: "https://asing.test" }, body: WEBP }));
    assert.equal(foreign.status, 403);
    const profile = await getProfile(new Request(`${ORIGIN}/api/v1/profil`, { headers: { cookie: cookie(true) } }));
    assert.equal(profile.status, 200);
    assert.equal((await profile.json()).sso, true);
  });
});
