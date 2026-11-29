import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { POST as logoutPost } from "../src/app/api/auth/logout/route";
import { POST as decisionsPost } from "../src/app/api/integration/decisions/route";

test("POST /api/auth/logout menolak permintaan CSRF lintas situs dengan 403", async () => {
  const req = new NextRequest("http://localhost:3100/api/auth/logout", {
    method: "POST",
    headers: { origin: "https://evil.example" },
  });
  const res = await logoutPost(req);
  assert.equal(res.status, 403);
});

test("POST /api/auth/logout mengarahkan ke IdP end_session bila OIDC_ISSUER diatur", async () => {
  const prevIssuer = process.env.OIDC_ISSUER;
  const prevOrigin = process.env.APP_ORIGIN;
  process.env.OIDC_ISSUER = "http://localhost:3000";
  process.env.APP_ORIGIN = "http://localhost:3100";
  try {
    const req = new NextRequest("http://localhost:3100/api/auth/logout", {
      method: "POST",
      headers: { origin: "http://localhost:3100" },
    });
    const res = await logoutPost(req);
    assert.equal(res.status, 303);
    assert.equal(
      res.headers.get("location"),
      "http://localhost:3000/api/oidc/logout?post_logout_redirect_uri=http%3A%2F%2Flocalhost%3A3100%2F",
    );
  } finally {
    if (prevIssuer === undefined) delete process.env.OIDC_ISSUER;
    else process.env.OIDC_ISSUER = prevIssuer;
    if (prevOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = prevOrigin;
  }
});

test("POST /api/integration/decisions menolak token rusak dengan 401 (bukan 500)", async () => {
  const prev = {
    issuer: process.env.OIDC_ISSUER,
    jwks: process.env.OIDC_JWKS_URI,
    aud: process.env.OIDC_SERVICE_AUDIENCE,
  };
  process.env.OIDC_ISSUER = "http://localhost:3000";
  process.env.OIDC_JWKS_URI = "http://127.0.0.1:1/jwks";
  process.env.OIDC_SERVICE_AUDIENCE = "smk-tiara-nusa-services";
  try {
    const req = new NextRequest("http://localhost:3100/api/integration/decisions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer invalid.jwt.token",
      },
      body: JSON.stringify({}),
    });
    const res = await decisionsPost(req);
    assert.equal(res.status, 401);
  } finally {
    if (prev.issuer === undefined) delete process.env.OIDC_ISSUER;
    else process.env.OIDC_ISSUER = prev.issuer;
    if (prev.jwks === undefined) delete process.env.OIDC_JWKS_URI;
    else process.env.OIDC_JWKS_URI = prev.jwks;
    if (prev.aud === undefined) delete process.env.OIDC_SERVICE_AUDIENCE;
    else process.env.OIDC_SERVICE_AUDIENCE = prev.aud;
  }
});
