import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { proxy, config } from "../src/proxy";

test("rute debug probe ditolak tanpa mengembalikan header maupun URL", () => {
  assert.ok(Array.isArray(config.matcher) && config.matcher.length > 0);
  const matcherSource = config.matcher[0];
  assert.ok(matcherSource, "matcher proxy wajib terdefinisi");
  const nextStyleRegex = new RegExp(`^${matcherSource}$`);
  assert.equal(nextStyleRegex.test("/api/__probe"), true);
  assert.equal(nextStyleRegex.test("/api/__probe/detail"), true);

  for (const url of [
    "http://localhost:3101/api/__probe?secret=contoh",
    "http://localhost:3101/api/__probe/detail",
  ]) {
    const request = new NextRequest(url, {
      method: "POST",
      headers: { authorization: "Bearer contoh", cookie: "tu_session=contoh" },
    });
    const response = proxy(request);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("content-type"), null);
  }
});
