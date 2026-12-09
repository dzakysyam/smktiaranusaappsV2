import test from "node:test";
import assert from "node:assert/strict";
import { createVerify, generateKeyPairSync } from "node:crypto";
import { loadReminders, readReminderConfig, resetReminderCache, signServiceToken } from "../src/lib/report-reminder-server";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const env = { OIDC_ISSUER: "https://humanis.sekolah.test", SERVICE_PRIVATE_KEY_PEM: pem, NODE_ENV: "production" };

test("pengingat: tanpa konfigurasi tidak menghubungi Humanis; http non-lokal ditolak di produksi", async () => {
  assert.equal(readReminderConfig({}), null);
  assert.equal(readReminderConfig({ ...env, HUMANIS_COMPLIANCE_URL: "http://humanis.sekolah.test/x" }), null);
  const result = await loadReminders(null, (() => { throw new Error("tidak boleh dipanggil"); }) as unknown as typeof fetch);
  assert.deepEqual(result, { configured: false, items: [], generatedAt: null });
});

test("pengingat: token RS256 service+jwt scope compliance:read untuk subjek website ini", () => {
  const config = readReminderConfig(env)!;
  assert.equal(config.url, "https://humanis.sekolah.test/api/v1/integrations/compliance");
  const token = signServiceToken(config);
  const [h, p, s] = token.split(".");
  const v = createVerify("RSA-SHA256");
  v.update(`${h}.${p}`);
  assert.ok(v.verify(publicKey, Buffer.from(s!, "base64url")));
  const header = JSON.parse(Buffer.from(h!, "base64url").toString());
  const payload = JSON.parse(Buffer.from(p!, "base64url").toString());
  assert.equal(header.typ, "service+jwt");
  assert.equal(payload.scope, "compliance:read");
  assert.equal(payload.sub, "tracer-study");
  assert.equal(payload.aud, "smk-tiara-nusa-services");
});

test("pengingat: hanya bidang dengan pengingat aktif; hasil disimpan sebentar lalu diambil ulang", async () => {
  resetReminderCache();
  let calls = 0;
  const fake = (async (_url: string, init: RequestInit) => {
    calls += 1;
    assert.match(String((init.headers as Record<string, string>).authorization), /^Bearer /);
    return new Response(JSON.stringify({ data: { generatedAt: "2026-12-21T03:00:00.000Z", fields: [
      { reminderEnabled: true, items: [{ kind: "LAPORAN_BULANAN_BELUM", severity: "BELUM", title: "Laporan bulanan Desember 2026 belum dikirim", detail: "Batas akhir 31 Desember 2026", feedback: null }] },
      { reminderEnabled: false, items: [{ kind: "KPI_BELUM", severity: "BELUM", title: "KPI mati", detail: "-", feedback: null }] },
    ] } }), { status: 200 });
  }) as unknown as typeof fetch;
  const config = readReminderConfig(env)!;
  const first = await loadReminders(config, fake, 1_000_000);
  assert.equal(first.items.length, 1);
  assert.equal(first.items[0]!.title, "Laporan bulanan Desember 2026 belum dikirim");
  await loadReminders(config, fake, 1_010_000);
  assert.equal(calls, 1);
  await loadReminders(config, fake, 1_030_000);
  assert.equal(calls, 2);
  resetReminderCache();
  await assert.rejects(loadReminders(config, (async () => new Response("x", { status: 503 })) as unknown as typeof fetch, 2_000_000));
});
