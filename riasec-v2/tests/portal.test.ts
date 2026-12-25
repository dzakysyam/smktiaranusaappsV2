import { test } from "node:test";
import assert from "node:assert/strict";
import { GET } from "../src/app/api/v1/integrations/summary/route";
import { hasPermission } from "../src/lib/rbac";
import { getPgPool } from "../src/lib/pg-pool";

test("Kepala Sekolah dapat memantau dan mengelola master tanpa mengirim asesmen", () => {
  assert.ok(hasPermission("KEPALA_SEKOLAH", "bk:detail"));
  assert.ok(hasPermission("KEPALA_SEKOLAH", "bk:master"));
  assert.ok(hasPermission("KEPALA_SEKOLAH", "bk:export"));
  assert.equal(hasPermission("KEPALA_SEKOLAH", "assessment:submit"), false);
});

test("kesalahan pemuatan kunci layanan menghasilkan 503 dan dapat dicoba lagi", async (t) => {
  const env = process.env;
  process.env = { ...env, OIDC_ISSUER: "https://humanis.test", OIDC_JWKS_URI: "https://humanis.test/jwks" };
  t.after(() => { process.env = env; });
  const req = new Request("https://riasec.test/summary", { headers: { authorization: "Bearer test" } });
  const fetchKeys = t.mock.method(globalThis, "fetch", async () => { throw new Error("offline"); });
  const response = await GET(req);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "JWKS_UNAVAILABLE");
  await GET(req);
  assert.equal(fetchKeys.mock.callCount(), 2);
});

test("produksi tanpa DATABASE_URL tidak menggunakan penyimpanan memori", (t) => {
  const env = process.env;
  process.env = { ...env, NODE_ENV: "production", DATABASE_URL: "" };
  t.after(() => { process.env = env; });
  assert.throws(() => getPgPool(), /DATABASE_URL/);
});
