import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hasPermission, mapOidcRolesToEpointRole } from "../src/lib/rbac";
import {
  buildImportReportCsv,
  buildTemplateCsv,
  buildTemplateXlsx,
  parseImportBuffer,
  validateImportFileMeta,
  validateImportMatrix,
} from "../src/lib/student-import";
import { parseClassParts, syncStudentsToPortals } from "../src/lib/student-sync";
import { createStudentSchema, neutralizeSpreadsheetCell } from "../src/lib/validation";

describe("E-Point RBAC ADMIN_IT & KEPALA_SEKOLAH super admin", () => {
  it("memetakan ADMIN_IT dan menolak role ADMIN lama, TATA_USAHA, serta SISWA", () => {
    assert.equal(mapOidcRolesToEpointRole(["ADMIN_IT"]), "ADMIN_IT");
    assert.equal(mapOidcRolesToEpointRole(["ADMIN"]), null);
    assert.equal(mapOidcRolesToEpointRole(["KEPALA_SEKOLAH"]), "KEPALA_SEKOLAH");
    assert.equal(mapOidcRolesToEpointRole(["BK"]), "BK");
    assert.equal(mapOidcRolesToEpointRole(["GURU"]), "GURU");
    assert.equal(mapOidcRolesToEpointRole(["TATA_USAHA"]), null);
    assert.equal(mapOidcRolesToEpointRole(["SISWA"]), null);
  });

  it("memberi izin kelola & impor siswa hanya kepada ADMIN_IT dan KEPALA_SEKOLAH", () => {
    assert.equal(hasPermission("ADMIN_IT", "epoint.student.manage"), true);
    assert.equal(hasPermission("ADMIN_IT", "epoint.student.import"), true);
    assert.equal(hasPermission("KEPALA_SEKOLAH", "epoint.student.manage"), true);
    assert.equal(hasPermission("KEPALA_SEKOLAH", "epoint.student.import"), true);
    assert.equal(hasPermission("BK", "epoint.student.manage"), false);
    assert.equal(hasPermission("BK", "epoint.student.import"), false);
    assert.equal(hasPermission("GURU", "epoint.student.manage"), false);
    assert.equal(hasPermission("GURU", "epoint.student.import"), false);
  });
});

describe("Validasi CRUD, impor CSV/XLSX, anti-formula injection, dan parser kelas", () => {
  it("menolak formula injection pada form siswa dan menetralkan CSV laporan", () => {
    const bad = createStudentSchema.safeParse({
      nis: "2026999",
      nama: "=CMD('calc')",
      namaKelas: "X MPLB 1",
      jurusan: "MPLB",
      jenisKelamin: "L",
    });
    assert.equal(bad.success, false);
    assert.equal(neutralizeSpreadsheetCell("=1+1"), "'=1+1");
    assert.equal(neutralizeSpreadsheetCell("@SUM(A1)"), "'@SUM(A1)");
  });

  it("memvalidasi metadata ekstensi, MIME, dan ukuran file impor", () => {
    assert.equal(validateImportFileMeta({ name: "siswa.csv", type: "text/csv", size: 100 }), null);
    assert.equal(
      validateImportFileMeta({
        name: "siswa.xlsx",
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        size: 100,
      }),
      null,
    );
    assert.ok(validateImportFileMeta({ name: "hack.exe", type: "application/octet-stream", size: 100 }));
    assert.ok(validateImportFileMeta({ name: "siswa.csv", type: "image/png", size: 100 }));
    assert.ok(validateImportFileMeta({ name: "siswa.csv", type: "text/csv", size: 6 * 1024 * 1024 }));
  });

  it("mendeteksi baris valid, duplikat file, duplikat DB, dan baris invalid", () => {
    const csv = [
      "nis,nisn,nama,kelas,jurusan,jenis_kelamin,status",
      "2026010,1234567890,Siswa Uji Satu,X MPLB 1,MPLB,L,AKTIF",
      "2026010,1234567891,Duplikat Di File,X MPLB 1,MPLB,P,AKTIF",
      "2026001,1234567892,Sudah Ada Di DB,X TJKT 1,TJKT,L,AKTIF",
      "2026011,,=MALICIOUS(),X TJKT 1,TJKT,L,AKTIF",
      ",1234567893,Tanpa NIS,X TJKT 2,TJKT,P,AKTIF",
    ].join("\n");
    return parseImportBuffer("uji.csv", Buffer.from(csv, "utf8")).then((matrix) => {
      const preview = validateImportMatrix(matrix, new Set(["2026001"]));
      assert.equal(preview.total, 5);
      assert.equal(preview.validCount, 1);
      assert.equal(preview.duplicateCount, 2);
      assert.equal(preview.invalidCount, 2);
      assert.equal(preview.rows[1]?.status, "duplicate_file");
      assert.equal(preview.rows[2]?.status, "duplicate_db");
      assert.equal(preview.rows[3]?.status, "invalid");
    });
  });

  it("menghasilkan template CSV & XLSX valid serta menolak XLSX palsu", async () => {
    assert.match(buildTemplateCsv(), /nis,nisn,nama,kelas,jurusan,jenis_kelamin,status/);
    const xlsxBuf = await buildTemplateXlsx();
    assert.ok(xlsxBuf.length > 500);
    const parsed = await parseImportBuffer("template.xlsx", xlsxBuf);
    assert.equal(parsed[0]?.[0], "nis");
    await assert.rejects(() => parseImportBuffer("palsu.xlsx", Buffer.from("not-a-zip")), /tidak valid/i);
    const report = buildImportReportCsv([{ rowNumber: 2, nis: "2026010", outcome: "DITOLAK", reason: "=bad" }]);
    assert.match(report, /'=bad/);
  });

  it("memecah nama kelas SMK Tiara Nusa untuk sinkronisasi SENTRA", () => {
    assert.equal(parseClassParts("X MPLB 1", "MPLB").tingkat, 10);
    assert.equal(parseClassParts("XI TJKT 2", "MPLB").jurusan, "TJKT");
    assert.equal(parseClassParts("XII MPLB 2", "MPLB").tingkat, 12);
    assert.equal(parseClassParts("XII MPLB 2", "MPLB").rombel, "2");
  });

  it("sinkronisasi ke eRapor mengembalikan SKIPPED bila env belum diatur", async () => {
    const prevUrl = process.env.ERAPORT_SYNC_URL;
    const prevSecret = process.env.ERAPORT_SYNC_SECRET;
    delete process.env.ERAPORT_SYNC_URL;
    delete process.env.ERAPORT_SYNC_SECRET;
    try {
      const report = await syncStudentsToPortals(
        [{ nis: "2026999", nisn: null, nama: "Siswa Uji", namaKelas: "X MPLB 1", jurusan: "MPLB", jenisKelamin: "L", status: "AKTIF", tahunLulus: null }],
        { sub: "test", name: "Test", role: "ADMIN_IT" },
      );
      const er = report.portals.find((p) => p.portal === "eraport");
      assert.ok(er);
      assert.equal(er.status, "SKIPPED");
    } finally {
      if (prevUrl !== undefined) process.env.ERAPORT_SYNC_URL = prevUrl;
      if (prevSecret !== undefined) process.env.ERAPORT_SYNC_SECRET = prevSecret;
    }
  });
});
