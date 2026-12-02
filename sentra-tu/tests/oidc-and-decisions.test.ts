import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { POST as logoutPost } from "../src/app/api/auth/logout/route";
import { POST as decisionsPost } from "../src/app/api/integration/decisions/route";
import { parseSession, roleFromClaims, seal } from "../src/lib/auth";
import { randomBytes } from "node:crypto";

test("RBAC OIDC SENTRA: role pusat dipetakan di server, klaim turunan diabaikan", () => {
  assert.equal(roleFromClaims({ roles: ["KEPALA_SEKOLAH"] }), "principal");
  assert.equal(roleFromClaims({ roles: ["TATA_USAHA"] }), "tu_staff");
  assert.equal(roleFromClaims({ roles: ["ADMIN"] }), "admin");
  // tu_verifier hanya lewat penugasan SENTRA, tidak dari klaim IdP
  assert.equal(roleFromClaims({ roles: ["TATA_USAHA", "tu_verifier"] }), "tu_staff");
  assert.equal(roleFromClaims({ roles: ["TATA_USAHA"] }, true), "tu_head");
  assert.equal(roleFromClaims({ roles: ["KEPALA_SEKOLAH"] }, true), "principal");
  assert.equal(roleFromClaims({ roles: ["ADMIN"] }, true), "admin");
  // klaim turunan tanpa role pusat ditolak
  assert.equal(roleFromClaims({ roles: ["principal"] }), null);
  assert.equal(roleFromClaims({ roles: ["tu_staff"] }), null);
  assert.equal(roleFromClaims({ roles: ["tu_verifier"] }, true), null);
  assert.equal(roleFromClaims({ roles: ["GURU"] }), null);
  assert.equal(roleFromClaims({ roles: ["BK"] }), null);
  assert.equal(roleFromClaims({ roles: ["SISWA"] }, true), null);
  assert.equal(roleFromClaims({ roles: "TATA_USAHA" }), null);
  assert.equal(roleFromClaims({}), null);

  const prevKey = process.env.SESSION_KEY;
  process.env.SESSION_KEY = randomBytes(32).toString("hex");
  try {
    const token = seal({
      actor: { subject: "kepsek-1", role: "principal" },
      expires: Date.now() + 60_000,
    });
    assert.deepEqual(parseSession(token), { subject: "kepsek-1", role: "principal" });

    const expired = seal({
      actor: { subject: "kepsek-1", role: "principal" },
      expires: Date.now() - 1_000,
    });
    assert.equal(parseSession(expired), null);
  } finally {
    if (prevKey === undefined) delete process.env.SESSION_KEY;
    else process.env.SESSION_KEY = prevKey;
  }
});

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

test("RBAC route: admin ditolak dari ruang kerja TU, sesi tanpa role dikenal ditolak", async () => {
  const { actor, masterDataActor } = await import("../src/lib/request");
  const prevKey = process.env.SESSION_KEY;
  process.env.SESSION_KEY = randomBytes(32).toString("hex");
  try {
    const req = (role: string) => {
      const r = new NextRequest("http://localhost:3100/api/letters");
      r.cookies.set("tu_session", seal({ actor: { subject: "uji", role }, expires: Date.now() + 60_000 }));
      return r;
    };
    assert.throws(() => actor(req("admin")), (e: { status?: number }) => e.status === 403);
    assert.equal(actor(req("tu_staff")).role, "tu_staff");
    assert.equal(actor(req("tu_head")).role, "tu_head");
    assert.equal(actor(req("tu_verifier")).role, "tu_verifier");
    assert.equal(actor(req("principal")).role, "principal");
    assert.throws(() => actor(req("GURU")), (e: { status?: number }) => e.status === 401);
    assert.equal(masterDataActor(req("admin"), "write").role, "admin");
    assert.equal(masterDataActor(req("tu_head"), "write").role, "tu_head");
    assert.equal(masterDataActor(req("tu_verifier"), "write").role, "tu_verifier");
    assert.throws(() => masterDataActor(req("tu_staff"), "write"), (e: { status?: number }) => e.status === 403);
    assert.throws(() => masterDataActor(req("principal"), "write"), (e: { status?: number }) => e.status === 403);
    assert.equal(masterDataActor(req("principal"), "read").role, "principal");
  } finally {
    if (prevKey === undefined) delete process.env.SESSION_KEY;
    else process.env.SESSION_KEY = prevKey;
  }
});
