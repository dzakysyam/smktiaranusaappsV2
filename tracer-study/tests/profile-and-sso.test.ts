import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { issueSessionToken, TRACER_SESSION_COOKIE, verifySessionDetail } from '../src/lib/auth';
import { POST as postSession } from '../src/app/api/v1/auth/session/route';
import { GET as getProfile } from '../src/app/api/v1/profil/route';
import { DELETE as deletePhoto, GET as getPhoto, PUT as putPhoto } from '../src/app/api/v1/profil/foto/route';

const ORIGIN = 'http://localhost:3200';
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50]);
const actor = { id: 'sso-sub-bk-01', displayName: 'Petugas BK Uji', role: 'BK' as const, alumniId: null };

function cookie(sso: boolean) {
  return `${TRACER_SESSION_COOKIE}=${issueSessionToken(actor, 600, { sso })}`;
}
function req(path: string, init: { method?: string; cookie?: string; body?: Uint8Array; origin?: string } = {}) {
  const headers: Record<string, string> = {};
  if (init.cookie) headers.cookie = init.cookie;
  if (init.origin) headers.origin = init.origin;
  if (init.body) headers['content-type'] = 'image/webp';
  return new Request(`${ORIGIN}${path}`, { method: init.method ?? 'GET', headers, body: init.body as BodyInit | undefined });
}

describe('Tracer Study: masuk hanya lewat SSO dan foto profil', () => {
  it('masuk langsung (akses cepat per peran) dinonaktifkan dengan 410', async () => {
    const res = await postSession();
    assert.equal(res.status, 410);
    assert.equal((await res.json()).error.code, 'DIRECT_LOGIN_DISABLED');
  });

  it('sesi dari callback OIDC bertanda SSO', () => {
    assert.equal(verifySessionDetail(issueSessionToken(actor, 600, { sso: true }))?.sso, true);
    assert.equal(verifySessionDetail(issueSessionToken(actor, 600))?.sso, false);
  });

  it('foto: tanpa sesi 401, non-SSO 403, SSO bisa simpan, baca, dan hapus foto miliknya', async () => {
    assert.equal((await getProfile(req('/api/v1/profil'))).status, 401);
    const nonSso = await putPhoto(req('/api/v1/profil/foto', { method: 'PUT', cookie: cookie(false), origin: ORIGIN, body: WEBP }));
    assert.equal(nonSso.status, 403);
    const foreign = await putPhoto(req('/api/v1/profil/foto', { method: 'PUT', cookie: cookie(true), origin: 'https://asing.test', body: WEBP }));
    assert.equal(foreign.status, 403);
    const fake = await putPhoto(req('/api/v1/profil/foto', { method: 'PUT', cookie: cookie(true), origin: ORIGIN, body: new TextEncoder().encode('<svg/>') }));
    assert.equal(fake.status, 415);

    const saved = await putPhoto(req('/api/v1/profil/foto', { method: 'PUT', cookie: cookie(true), origin: ORIGIN, body: WEBP }));
    assert.equal(saved.status, 200);
    const profile = await (await getProfile(req('/api/v1/profil', { cookie: cookie(true) }))).json();
    assert.equal(profile.sso, true);
    assert.equal(typeof profile.photoVersion, 'number');
    const photo = await getPhoto(req('/api/v1/profil/foto', { cookie: cookie(true) }));
    assert.equal(photo.headers.get('content-type'), 'image/webp');
    assert.equal(photo.headers.get('x-content-type-options'), 'nosniff');
    assert.equal((await deletePhoto(req('/api/v1/profil/foto', { method: 'DELETE', cookie: cookie(true), origin: ORIGIN }))).status, 200);
    assert.equal((await getPhoto(req('/api/v1/profil/foto', { cookie: cookie(true) }))).status, 404);
  });
});
