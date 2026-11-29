import { test } from "node:test";
import assert from "node:assert/strict";
import { deliverReport } from "../src/lib/report-delivery";

const eventId = "6b606a34-8be4-414c-8b3d-f32c77f20ee7";
const payload = { sourceSystem: "SENTRA", reportId: "report-1", version: 1 };
const config = {
  url: "https://humanis.example/api/v1/integrations/reports",
  token: "uji-token",
  baseDelayMs: 1,
};

test("pengiriman laporan memakai bearer layanan dan idempotency key", async () => {
  let request: Request | undefined;
  await deliverReport(payload, eventId, config, async (input, init) => {
    request = new Request(input, init);
    return Response.json({ acceptedVersion: 1 }, { status: 200 });
  });
  assert.equal(request?.method, "POST");
  assert.equal(request?.headers.get("authorization"), "Bearer uji-token");
  assert.equal(request?.headers.get("idempotency-key"), eventId);
  assert.deepEqual(await request?.json(), payload);
});

test("respons tidak cocok dan kegagalan HTTP tidak menandai terkirim", async () => {
  await assert.rejects(
    deliverReport(payload, eventId, { ...config, maxAttempts: 1 }, async () =>
      Response.json({ acceptedVersion: 2 }),
    ),
    /konfirmasi/i,
  );
  await assert.rejects(
    deliverReport(payload, eventId, { ...config, maxAttempts: 1 }, async () =>
      new Response(null, { status: 503 }),
    ),
    /gagal/i,
  );
});

test("tujuan tanpa HTTPS dan kunci tidak valid ditolak sebelum jaringan", async () => {
  let called = false;
  const fetcher = async () => {
    called = true;
    return Response.json({ acceptedVersion: 1 });
  };
  await assert.rejects(
    deliverReport(payload, eventId, { ...config, url: "http://humanis.example/reports" }, fetcher),
    /HTTPS/,
  );
  await assert.rejects(deliverReport(payload, "invalid", config, fetcher), /idempotensi/i);
  assert.equal(called, false);
});

test("pengiriman laporan menolak pengalihan agar payload tetap pada tujuan yang dikonfigurasi", async () => {
  const fetcher: typeof fetch = async (_input, init) => {
    assert.equal(init?.redirect, "error");
    return Response.json({ acceptedVersion: 1 });
  };
  await deliverReport(payload, eventId, config, fetcher);
});

test("kegagalan sementara 5xx diulang terbatas dengan idempotency key sama hingga berhasil", async () => {
  let attempts = 0;
  const seenKeys: string[] = [];
  await deliverReport(payload, eventId, { ...config, maxAttempts: 3, baseDelayMs: 2 }, async (_i, init) => {
    attempts += 1;
    seenKeys.push(new Headers(init?.headers).get("idempotency-key") ?? "");
    if (attempts < 3) {
      return new Response(null, { status: 503 });
    }
    return Response.json({ acceptedVersion: 1 }, { status: 200 });
  });
  assert.equal(attempts, 3);
  assert.deepEqual(seenKeys, [eventId, eventId, eventId]);
});

test("kesalahan 4xx langsung berhenti tanpa retry sementara 5xx berlanjut sampai batas percobaan", async () => {
  let clientAttempts = 0;
  await assert.rejects(
    deliverReport(payload, eventId, { ...config, maxAttempts: 3 }, async () => {
      clientAttempts += 1;
      return new Response(null, { status: 409 });
    }),
    /HTTP 409/,
  );
  assert.equal(clientAttempts, 1);

  let serverAttempts = 0;
  await assert.rejects(
    deliverReport(payload, eventId, { ...config, maxAttempts: 3, baseDelayMs: 1 }, async () => {
      serverAttempts += 1;
      return new Response(null, { status: 502 });
    }),
    /HTTP 502/,
  );
  assert.equal(serverAttempts, 3);
});
