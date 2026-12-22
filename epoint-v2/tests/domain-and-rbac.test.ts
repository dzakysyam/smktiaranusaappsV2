import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createSign, generateKeyPairSync } from "node:crypto";
import {
  BATAS_BAIK,
  BATAS_CUKUP,
  BATAS_SANGAT_BAIK,
  SKOR_AWAL,
  enrichStudentSummary,
  hitungPredikat,
  hitungSkorAkhir,
  sanitizeCsvCell,
  sortStudentsByScore,
} from "../src/domain/points";
import { createPkcePair, safeReturnPath, verifyRs256TokenWithJwks } from "../src/lib/oidc";
import { formatEpointRoleLabel, hasPermission, mapOidcRolesToEpointRole } from "../src/lib/rbac";
import { createSessionCookieValue, parseSessionCookieValue } from "../src/lib/session";
import { createAchievementSchema, createViolationSchema } from "../src/lib/validation";

describe("Domain perhitungan poin dan predikat E-Point", () => {
  it("menghitung skor akhir sesuai rumus config.php (100 - pelanggaran + prestasi)", () => {
    assert.equal(SKOR_AWAL, 100);
    assert.equal(hitungSkorAkhir(0, 0), 100);
    assert.equal(hitungSkorAkhir(23, 10), 87);
    assert.equal(hitungSkorAkhir(70, 0), 30);
    assert.equal(hitungSkorAkhir(0, 40), 140);
  });

  it("menentukan predikat akurat di setiap ambang batas", () => {
    assert.equal(hitungPredikat(BATAS_SANGAT_BAIK).label, "Sangat Baik");
    assert.equal(hitungPredikat(BATAS_SANGAT_BAIK - 1).label, "Baik");
    assert.equal(hitungPredikat(BATAS_BAIK).label, "Baik");
    assert.equal(hitungPredikat(BATAS_BAIK - 1).label, "Cukup");
    assert.equal(hitungPredikat(BATAS_CUKUP).label, "Cukup");
    assert.equal(hitungPredikat(BATAS_CUKUP - 1).label, "Perlu Pembinaan");
  });

  it("mengurutkan skor terendah dan tertinggi serta menyaring sel CSV berbahaya", () => {
    const a = enrichStudentSummary({
      id: 1,
      nis: "DEMO-1",
      nisn: null,
      nama: "A",
      kelasId: 1,
      namaKelas: "X MPLB 1",
      jurusan: "MPLB",
      totalPelanggaran: 20,
      jumlahPelanggaran: 1,
      totalPrestasi: 0,
      jumlahPrestasi: 0,
    });
    const b = enrichStudentSummary({
      id: 2,
      nis: "DEMO-2",
      nisn: null,
      nama: "B",
      kelasId: 2,
      namaKelas: "X TJKT 1",
      jurusan: "TJKT",
      totalPelanggaran: 0,
      jumlahPelanggaran: 0,
      totalPrestasi: 15,
      jumlahPrestasi: 1,
    });

    assert.equal(sortStudentsByScore([a, b], "terendah")[0]?.id, 1);
    assert.equal(sortStudentsByScore([a, b], "tertinggi")[0]?.id, 2);
    assert.equal(sanitizeCsvCell("=CMD()"), "\"'=CMD()\"");
    assert.equal(sanitizeCsvCell('Siswa "Uji"'), '"Siswa ""Uji"""');
  });
});

describe("RBAC dan Validasi E-Point", () => {
  it("memetakan role OIDC resmi dan menolak role ADMIN lama, TATA_USAHA, serta SISWA", () => {
    assert.equal(mapOidcRolesToEpointRole(["KEPALA_SEKOLAH"]), "KEPALA_SEKOLAH");
    assert.equal(mapOidcRolesToEpointRole(["principal"]), "KEPALA_SEKOLAH");
    assert.equal(mapOidcRolesToEpointRole(["ADMIN_IT"]), "ADMIN_IT");
    assert.equal(mapOidcRolesToEpointRole(["ADMIN"]), null);
    assert.equal(mapOidcRolesToEpointRole(["BK"]), "BK");
    assert.equal(mapOidcRolesToEpointRole(["GURU"]), "GURU");
    assert.equal(mapOidcRolesToEpointRole(["TATA_USAHA"]), null);
    assert.equal(mapOidcRolesToEpointRole(["SISWA"]), null);
    assert.equal(mapOidcRolesToEpointRole([]), null);
  });

  it("menegakkan pemisahan permission per role dengan super admin KEPALA_SEKOLAH & ADMIN_IT", () => {
    assert.equal(hasPermission("KEPALA_SEKOLAH", "epoint.read"), true);
    assert.equal(hasPermission("KEPALA_SEKOLAH", "epoint.reports.export"), true);
    assert.equal(hasPermission("KEPALA_SEKOLAH", "epoint.points.create"), true);
    assert.equal(hasPermission("KEPALA_SEKOLAH", "epoint.points.delete"), true);
    assert.equal(hasPermission("KEPALA_SEKOLAH", "epoint.student.manage"), true);
    assert.equal(hasPermission("KEPALA_SEKOLAH", "epoint.student.import"), true);

    assert.equal(hasPermission("GURU", "epoint.points.create"), true);
    assert.equal(hasPermission("GURU", "epoint.points.delete"), false);
    assert.equal(hasPermission("GURU", "epoint.reports.export"), false);

    assert.equal(hasPermission("BK", "epoint.points.create"), true);
    assert.equal(hasPermission("BK", "epoint.points.delete"), true);
    assert.equal(hasPermission("BK", "epoint.settings.manage"), false);

    assert.equal(hasPermission("ADMIN_IT", "epoint.settings.manage"), true);
    assert.equal(formatEpointRoleLabel("ADMIN_IT"), "Admin IT");
    assert.equal(formatEpointRoleLabel("KEPALA_SEKOLAH"), "Kepala Sekolah");
  });

  it("memvalidasi form pelanggaran multi-kategori dan prestasi dengan Zod", () => {
    const okMulti = createViolationSchema.safeParse({
      siswaId: 1,
      kategoriIds: [1, 3, 1],
      tanggal: "2026-11-30",
      keterangan: "Terlambat dan atribut tidak lengkap",
    });
    assert.equal(okMulti.success, true);
    if (okMulti.success) {
      assert.deepEqual(okMulti.data.kategoriIds, [1, 3]);
    }

    const badDate = createViolationSchema.safeParse({
      siswaId: 1,
      kategoriIds: [1],
      tanggal: "2026-02-30",
    });
    assert.equal(badDate.success, false);

    const badAchievement = createAchievementSchema.safeParse({
      siswaId: 0,
      kategoriId: 1,
      tanggal: "2026-11-30",
    });
    assert.equal(badAchievement.success, false);
  });
});

describe("OIDC PKCE, RS256 ID Token, dan Cookie Sesi", () => {
  it("memverifikasi token RS256 via JWKS termasuk issuer, audience, dan nonce", () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const jwk = publicKey.export({ format: "jwk" });
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "k1" })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        iss: "http://localhost:3000",
        sub: "demo-user-bk",
        aud: "epoint-app",
        nonce: "nonce-123",
        roles: ["BK"],
        iat: now,
        exp: now + 300,
      }),
    ).toString("base64url");

    const signer = createSign("RSA-SHA256");
    signer.update(`${header}.${payload}`);
    signer.end();
    const jwt = `${header}.${payload}.${signer.sign(privateKey).toString("base64url")}`;

    const verified = verifyRs256TokenWithJwks(
      jwt,
      { keys: [{ ...jwk, kid: "k1", alg: "RS256" }] },
      { issuer: "http://localhost:3000", audience: "epoint-app", nonce: "nonce-123" },
    );
    assert.ok(verified);
    assert.equal(verified.sub, "demo-user-bk");

    const wrongNonce = verifyRs256TokenWithJwks(
      jwt,
      { keys: [{ ...jwk, kid: "k1", alg: "RS256" }] },
      { issuer: "http://localhost:3000", audience: "epoint-app", nonce: "wrong" },
    );
    assert.equal(wrongNonce, null);

    const pkce = createPkcePair();
    assert.ok(pkce.verifier.length >= 32);
    assert.ok(pkce.challenge.length >= 32);
    assert.equal(safeReturnPath("//evil.example"), "/");
    assert.equal(safeReturnPath("/pelanggaran"), "/pelanggaran");

    const cookieVal = createSessionCookieValue({
      sub: "u-1",
      name: "Demo BK",
      role: "BK",
    });
    const session = parseSessionCookieValue(cookieVal);
    assert.equal(session?.role, "BK");
    assert.equal(parseSessionCookieValue(`${cookieVal}tampered`), null);
  });
});
