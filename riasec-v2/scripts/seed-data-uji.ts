/**
 * Seed / reset dataset uji RIASEC untuk PostgreSQL lokal / staging (`riasec.*`).
 * Ditolak pada `NODE_ENV=production` atau `VERCEL_ENV=production`.
 *
 *   npx tsx scripts/seed-data-uji.ts
 *   npx tsx scripts/seed-data-uji.ts --reset
 */
import { Pool } from "pg";
import { buatDataUjiRiasec } from "../src/lib/demo-lokal";

async function main() {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") {
    throw new Error("Seed data uji RIASEC dilarang dijalankan pada produksi.");
  }
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL wajib diisi. Untuk uji tanpa PostgreSQL, gunakan RIASEC_LOCAL_DEMO=1.");
  }

  const reset = process.argv.includes("--reset");
  const pool = new Pool({ connectionString });

  try {
    if (reset) {
      await pool.query(`DELETE FROM riasec.assessments WHERE id LIKE 'uji-%'`);
      await pool.query(`DELETE FROM riasec.master_students WHERE id LIKE 'uji-%'`);
      console.log("Reset data uji RIASEC selesai (hanya baris berawalan uji- yang dihapus).");
      return;
    }

    const demo = buatDataUjiRiasec();
    for (const s of demo.students) {
      await pool.query(
        `INSERT INTO riasec.master_students (id, nis, nama, kelas, jenis_kelamin, periode)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (nis, periode) DO UPDATE
         SET nama = EXCLUDED.nama, kelas = EXCLUDED.kelas, jenis_kelamin = EXCLUDED.jenis_kelamin`,
        [s.id, s.nis, s.nama, s.kelas, s.jenisKelamin, s.periode],
      );
    }

    for (const a of demo.assessments) {
      await pool.query(
        `INSERT INTO riasec.assessments (
          id, period_label, nis, nama, kelas, jenis_kelamin, holland_code, dominant,
          minat_scores, bakat_scores, riasec_scores, top_talents, open_answers, raw_answers,
          instrument_version, submitted_by_sub
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8,
          $9::jsonb, $10::jsonb, $11::jsonb, $12::jsonb, $13::jsonb, $14::jsonb,
          $15, $16
        )
        ON CONFLICT (nis, period_label) DO UPDATE SET
          holland_code = EXCLUDED.holland_code,
          dominant = EXCLUDED.dominant,
          minat_scores = EXCLUDED.minat_scores,
          bakat_scores = EXCLUDED.bakat_scores,
          riasec_scores = EXCLUDED.riasec_scores,
          top_talents = EXCLUDED.top_talents`,
        [
          a.id,
          a.periodLabel,
          a.nis,
          a.nama,
          a.kelas,
          a.jenisKelamin,
          a.hollandCode,
          a.dominant,
          JSON.stringify(a.minatScores),
          JSON.stringify(a.bakatScores),
          JSON.stringify(a.riasecScores),
          JSON.stringify(a.topTalents),
          JSON.stringify(a.openAnswers),
          JSON.stringify(a.rawAnswers),
          a.instrumentVersion,
          a.submittedBySub,
        ],
      );
    }

    console.log(JSON.stringify({ status: "ok", students: demo.students.length, assessments: demo.assessments.length }));
  } finally {
    await pool.end();
  }
}

void main();
