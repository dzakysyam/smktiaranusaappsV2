import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { proxy, config } from "../src/proxy";

test("rute debug probe ditolak tanpa mengembalikan header maupun URL", () => {
  assert.deepEqual(config.matcher, ["/api/__probe/:path*"]);
  const request = new NextRequest("http://localhost:3101/api/__probe?secret=contoh", {
    method: "POST",
    headers: { authorization: "Bearer contoh", cookie: "tu_session=contoh" },
  });
  const response = proxy(request);
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("content-type"), null);
});
