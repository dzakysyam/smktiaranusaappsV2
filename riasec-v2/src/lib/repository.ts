import { randomUUID } from "node:crypto";
import { buatDataUjiRiasec } from "./demo-lokal";
import { getPgPool } from "./pg-pool";
import { StorageReadError } from "./storage-diagnostics";
import {
  computeRiasecResult,
  DEFAULT_PERIOD_LABEL,
  type BakatScores,
  type MinatScores,
  type OpenAnswers,
  type RiasecCode,
  type RiasecScores,
} from "./riasec-instrument";

export type StudentStatus = "AKTIF" | "NONAKTIF";

export type MasterStudentRecord = {
  readonly id: string;
  readonly nis: string;
  readonly nama: string;
  readonly kelas: string;
  readonly jenisKelamin: "L" | "P";
  readonly periode: string;
  readonly status: StudentStatus;
  readonly createdAt: string;
};

export type AssessmentRecord = {
  readonly id: string;
  readonly periodLabel: string;
  readonly nis: string;
  readonly nama: string;
  readonly kelas: string;
  readonly jenisKelamin: "L" | "P";
  readonly hollandCode: string;
  readonly dominant: RiasecCode;
  readonly minatScores: MinatScores;
  readonly bakatScores: BakatScores;
  readonly riasecScores: RiasecScores;
  readonly topTalents: readonly string[];
  readonly openAnswers: OpenAnswers;
  readonly rawAnswers: {
    readonly minat: Record<number, number>;
    readonly bakat: Record<number, number>;
    readonly riasec: Record<number, number>;
  };
  readonly instrumentVersion: string;
  readonly submittedBySub: string;
  readonly createdAt: string;
};

export type AssessmentDraftRecord = {
  readonly nis: string;
  readonly periodLabel: string;
  readonly nama: string;
  readonly kelas: string;
  readonly jenisKelamin: "L" | "P";
  readonly currentStep: number;
  readonly minatAnswers: Record<number, number>;
  readonly bakatAnswers: Record<number, number>;
  readonly riasecAnswers: Record<number, number>;
  readonly openAnswers: OpenAnswers;
  readonly ownerSub: string;
  readonly updatedAt: string;
};

export type ClassCompletionRow = {
  readonly kelas: string;
  readonly totalSiswa: number;
  readonly sudahAsesmen: number;
  readonly belumAsesmen: number;
  readonly persenBelum: number;
  readonly persenSudah: number;
};

export type BkDashboardData = {
  readonly isDemo?: boolean;
  readonly periodLabel: string;
  readonly availablePeriods: readonly string[];
  readonly availableClasses: readonly string[];
  readonly totalSiswa: number;
  readonly sudahAsesmen: number;
  readonly belumAsesmen: number;
  readonly participationPct: number;
  readonly classProgress: readonly ClassCompletionRow[];
  readonly typeCounts: Record<RiasecCode, number>;
  readonly recentAssessments: readonly AssessmentRecord[];
  readonly assessments: readonly AssessmentRecord[];
};

const memStudents: MasterStudentRecord[] = [];
const memAssessments: AssessmentRecord[] = [];
const memDrafts = new Map<string, AssessmentDraftRecord>();
const memPhotos = new Map<string, { contentType: string; data: Buffer; updatedAt: Date }>();
let memDemoSeeded = false;

function ensureLocalDemoMemory(): void {
  if (memDemoSeeded || getPgPool()) return;
  if (process.env.NODE_ENV === "production" || process.env.RIASEC_LOCAL_DEMO !== "1") return;
  const demo = buatDataUjiRiasec();
  memStudents.push(...demo.students);
  memAssessments.push(...demo.assessments);
  memDemoSeeded = true;
}

const tableDefinitions = {
  master_students: `
    CREATE TABLE IF NOT EXISTS riasec.master_students (
      id TEXT PRIMARY KEY,
      nis TEXT NOT NULL,
      nama TEXT NOT NULL,
      kelas TEXT NOT NULL,
      jenis_kelamin TEXT NOT NULL,
      periode TEXT NOT NULL DEFAULT '2026/2027',
      status TEXT NOT NULL DEFAULT 'AKTIF',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (nis, periode)
    )
  `,
  assessments: `
    CREATE TABLE IF NOT EXISTS riasec.assessments (
      id TEXT PRIMARY KEY,
      period_label TEXT NOT NULL DEFAULT '2026/2027',
      nis TEXT NOT NULL,
      nama TEXT NOT NULL,
      kelas TEXT NOT NULL,
      jenis_kelamin TEXT NOT NULL,
      holland_code TEXT NOT NULL,
      dominant TEXT NOT NULL,
      minat_scores JSONB NOT NULL,
      bakat_scores JSONB NOT NULL,
      riasec_scores JSONB NOT NULL,
      top_talents JSONB NOT NULL,
      open_answers JSONB NOT NULL,
      raw_answers JSONB NOT NULL,
      instrument_version TEXT NOT NULL DEFAULT 'v1-smktn-4pt',
      submitted_by_sub TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (nis, period_label)
    )
  `,
  assessment_drafts: `
    CREATE TABLE IF NOT EXISTS riasec.assessment_drafts (
      nis TEXT NOT NULL,
      period_label TEXT NOT NULL DEFAULT '2026/2027',
      nama TEXT NOT NULL,
      kelas TEXT NOT NULL,
      jenis_kelamin TEXT NOT NULL,
      current_step INTEGER NOT NULL DEFAULT 1,
      minat_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
      bakat_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
      riasec_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
      open_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
      owner_sub TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (nis, period_label)
    )
  `,
  profile_photos: `
    CREATE TABLE IF NOT EXISTS riasec.profile_photos (
      subject TEXT PRIMARY KEY,
      content_type TEXT NOT NULL,
      data BYTEA NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `,
};

type TableName = keyof typeof tableDefinitions;
const ready = new Map<TableName, Promise<void>>();
let masterHasStatusColumn = false;

async function prepareTable(table: TableName): Promise<void> {
  const pool = getPgPool();
  if (!pool) return;
  // Akun pembaca tidak harus menjadi pemilik tabel. Periksa katalog sebelum DDL.
  const { rows: [state] } = await pool.query<{
    has_schema: boolean; has_table: boolean; has_status: boolean;
  }>(`
    SELECT to_regnamespace('riasec') IS NOT NULL AS has_schema,
           to_regclass($1) IS NOT NULL AS has_table,
           EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = to_regclass($1)
                   AND attname = 'status' AND NOT attisdropped) AS has_status
  `, [`riasec.${table}`]);

  if (!state.has_schema) await pool.query("CREATE SCHEMA IF NOT EXISTS riasec");
  if (!state.has_table) {
    await pool.query(tableDefinitions[table]);
    if (table === "master_students") masterHasStatusColumn = true;
  } else if (table === "master_students") {
    masterHasStatusColumn = state.has_status;
    if (!state.has_status) {
      try {
        await pool.query("ALTER TABLE riasec.master_students ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'AKTIF'");
        masterHasStatusColumn = true;
      } catch {
        // Role database mungkin tidak memiliki hak ALTER TABLE pada tabel milik role lain
        masterHasStatusColumn = false;
      }
    }
  }
}

// Satu proses inisialisasi pada cold start. Jika gagal, permintaan berikutnya bisa mencoba lagi.
let preparing: Promise<void> = Promise.resolve();
function ensureTable(table: TableName): Promise<void> {
  const existing = ready.get(table);
  if (existing) return existing;
  const setup = preparing.then(() => prepareTable(table));
  ready.set(table, setup);
  preparing = setup.catch(() => { ready.delete(table); });
  return setup;
}

export class DuplicateAssessmentError extends Error {
  constructor(readonly existing: AssessmentRecord) {
    super("Asesmen untuk NIS ini pada periode berjalan sudah pernah dikirim.");
  }
}

function normalizeStudentStatus(raw: string | undefined | null): StudentStatus {
  return raw?.trim().toUpperCase() === "NONAKTIF" ? "NONAKTIF" : "AKTIF";
}

export async function listMasterStudents(
  periodLabel = DEFAULT_PERIOD_LABEL,
  options?: { includeInactive?: boolean },
): Promise<MasterStudentRecord[]> {
  ensureLocalDemoMemory();
  const includeInactive = Boolean(options?.includeInactive);
  const pool = getPgPool();
  if (!pool) {
    return memStudents
      .filter((s) => (!periodLabel || s.periode === periodLabel) && (includeInactive || s.status === "AKTIF"))
      .sort((a, b) => a.kelas.localeCompare(b.kelas, "id") || a.nama.localeCompare(b.nama, "id"));
  }
  await ensureTable("master_students");
  const selectCols = masterHasStatusColumn
    ? "id, nis, nama, kelas, jenis_kelamin, periode, status, created_at"
    : "id, nis, nama, kelas, jenis_kelamin, periode, created_at";
  const whereClause =
    masterHasStatusColumn && !includeInactive ? "WHERE periode = $1 AND status = 'AKTIF'" : "WHERE periode = $1";
  const res = await pool.query<{
    id: string;
    nis: string;
    nama: string;
    kelas: string;
    jenis_kelamin: "L" | "P";
    periode: string;
    status?: string | null;
    created_at: Date;
  }>(
    `SELECT ${selectCols}
     FROM riasec.master_students
     ${whereClause}
     ORDER BY kelas ASC, nama ASC`,
    [periodLabel],
  );
  return res.rows.map((r) => ({
    id: r.id,
    nis: r.nis,
    nama: r.nama,
    kelas: r.kelas,
    jenisKelamin: r.jenis_kelamin,
    periode: r.periode,
    status: normalizeStudentStatus(r.status),
    createdAt: r.created_at.toISOString(),
  }));
}

export async function upsertMasterStudent(input: {
  nis: string;
  nama: string;
  kelas: string;
  jenisKelamin: "L" | "P";
  periode?: string;
  status?: StudentStatus;
}): Promise<MasterStudentRecord> {
  const periode = input.periode?.trim() || DEFAULT_PERIOD_LABEL;
  const pool = getPgPool();
  if (!pool) {
    const existingIdx = memStudents.findIndex((s) => s.nis === input.nis && s.periode === periode);
    const existing = existingIdx >= 0 ? memStudents[existingIdx]! : null;
    const rec: MasterStudentRecord = {
      id: existing ? existing.id : randomUUID(),
      nis: input.nis,
      nama: input.nama,
      kelas: input.kelas,
      jenisKelamin: input.jenisKelamin,
      periode,
      status: input.status ?? existing?.status ?? "AKTIF",
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
    };
    if (existingIdx >= 0) memStudents[existingIdx] = rec;
    else memStudents.push(rec);
    return rec;
  }
  await ensureTable("master_students");
  const id = randomUUID();
  if (masterHasStatusColumn) {
    const status = input.status ?? "AKTIF";
    const updateStatusSql = input.status ? ", status = EXCLUDED.status" : "";
    const res = await pool.query<{
      id: string;
      nis: string;
      nama: string;
      kelas: string;
      jenis_kelamin: "L" | "P";
      periode: string;
      status: string;
      created_at: Date;
    }>(
      `INSERT INTO riasec.master_students (id, nis, nama, kelas, jenis_kelamin, periode, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (nis, periode) DO UPDATE
       SET nama = EXCLUDED.nama, kelas = EXCLUDED.kelas, jenis_kelamin = EXCLUDED.jenis_kelamin${updateStatusSql}
       RETURNING id, nis, nama, kelas, jenis_kelamin, periode, status, created_at`,
      [id, input.nis, input.nama, input.kelas, input.jenisKelamin, periode, status],
    );
    const r = res.rows[0]!;
    return {
      id: r.id,
      nis: r.nis,
      nama: r.nama,
      kelas: r.kelas,
      jenisKelamin: r.jenis_kelamin,
      periode: r.periode,
      status: normalizeStudentStatus(r.status),
      createdAt: r.created_at.toISOString(),
    };
  }
  const res = await pool.query<{
    id: string;
    nis: string;
    nama: string;
    kelas: string;
    jenis_kelamin: "L" | "P";
    periode: string;
    created_at: Date;
  }>(
    `INSERT INTO riasec.master_students (id, nis, nama, kelas, jenis_kelamin, periode)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (nis, periode) DO UPDATE
     SET nama = EXCLUDED.nama, kelas = EXCLUDED.kelas, jenis_kelamin = EXCLUDED.jenis_kelamin
     RETURNING id, nis, nama, kelas, jenis_kelamin, periode, created_at`,
    [id, input.nis, input.nama, input.kelas, input.jenisKelamin, periode],
  );
  const r = res.rows[0]!;
  return {
    id: r.id,
    nis: r.nis,
    nama: r.nama,
    kelas: r.kelas,
    jenisKelamin: r.jenis_kelamin,
    periode: r.periode,
    status: "AKTIF",
    createdAt: r.created_at.toISOString(),
  };
}

export async function setMasterStudentStatus(
  nis: string,
  status: StudentStatus,
  periodLabel = DEFAULT_PERIOD_LABEL,
): Promise<MasterStudentRecord | null> {
  const cleanNis = nis.trim();
  const periode = periodLabel.trim() || DEFAULT_PERIOD_LABEL;
  const pool = getPgPool();
  if (!pool) {
    const idx = memStudents.findIndex((s) => s.nis === cleanNis && s.periode === periode);
    if (idx < 0) return null;
    const updated: MasterStudentRecord = { ...memStudents[idx]!, status };
    memStudents[idx] = updated;
    return updated;
  }
  await ensureTable("master_students");
  if (!masterHasStatusColumn) {
    throw new Error("Kolom status pada master_students belum tersedia di database.");
  }
  const res = await pool.query<{
    id: string;
    nis: string;
    nama: string;
    kelas: string;
    jenis_kelamin: "L" | "P";
    periode: string;
    status: string;
    created_at: Date;
  }>(
    `UPDATE riasec.master_students
     SET status = $1
     WHERE nis = $2 AND periode = $3
     RETURNING id, nis, nama, kelas, jenis_kelamin, periode, status, created_at`,
    [status, cleanNis, periode],
  );
  if (res.rows.length === 0) return null;
  const r = res.rows[0]!;
  return {
    id: r.id,
    nis: r.nis,
    nama: r.nama,
    kelas: r.kelas,
    jenisKelamin: r.jenis_kelamin,
    periode: r.periode,
    status: normalizeStudentStatus(r.status),
    createdAt: r.created_at.toISOString(),
  };
}

export async function deleteMasterStudent(id: string): Promise<boolean> {
  const pool = getPgPool();
  if (!pool) {
    const idx = memStudents.findIndex((s) => s.id === id);
    if (idx < 0) return false;
    memStudents.splice(idx, 1);
    return true;
  }
  await ensureTable("master_students");
  const res = await pool.query(`DELETE FROM riasec.master_students WHERE id = $1`, [id]);
  return (res.rowCount ?? 0) > 0;
}

function mapAssessmentRow(r: {
  id: string;
  period_label: string;
  nis: string;
  nama: string;
  kelas: string;
  jenis_kelamin: "L" | "P";
  holland_code: string;
  dominant: RiasecCode;
  minat_scores: MinatScores;
  bakat_scores: BakatScores;
  riasec_scores: RiasecScores;
  top_talents: string[];
  open_answers: OpenAnswers;
  raw_answers: AssessmentRecord["rawAnswers"];
  instrument_version: string;
  submitted_by_sub: string;
  created_at: Date;
}): AssessmentRecord {
  return {
    id: r.id,
    periodLabel: r.period_label,
    nis: r.nis,
    nama: r.nama,
    kelas: r.kelas,
    jenisKelamin: r.jenis_kelamin,
    hollandCode: r.holland_code,
    dominant: r.dominant,
    minatScores: r.minat_scores,
    bakatScores: r.bakat_scores,
    riasecScores: r.riasec_scores,
    topTalents: r.top_talents,
    openAnswers: r.open_answers,
    rawAnswers: r.raw_answers,
    instrumentVersion: r.instrument_version,
    submittedBySub: r.submitted_by_sub,
    createdAt: r.created_at.toISOString(),
  };
}

export async function findAssessmentByNisAndPeriod(
  nis: string,
  periodLabel = DEFAULT_PERIOD_LABEL,
): Promise<AssessmentRecord | null> {
  const pool = getPgPool();
  if (!pool) {
    return memAssessments.find((a) => a.nis === nis && a.periodLabel === periodLabel) ?? null;
  }
  await ensureTable("assessments");
  const res = await pool.query(
    `SELECT * FROM riasec.assessments WHERE nis = $1 AND period_label = $2 LIMIT 1`,
    [nis, periodLabel],
  );
  if (res.rows.length === 0) return null;
  return mapAssessmentRow(res.rows[0]);
}

export async function findAssessmentById(id: string): Promise<AssessmentRecord | null> {
  const pool = getPgPool();
  if (!pool) {
    return memAssessments.find((a) => a.id === id) ?? null;
  }
  await ensureTable("assessments");
  const res = await pool.query(`SELECT * FROM riasec.assessments WHERE id = $1 LIMIT 1`, [id]);
  if (res.rows.length === 0) return null;
  return mapAssessmentRow(res.rows[0]);
}

export async function submitAssessment(input: {
  periodLabel?: string;
  nis: string;
  nama: string;
  kelas: string;
  jenisKelamin: "L" | "P";
  minatAnswers: Record<number, number>;
  bakatAnswers: Record<number, number>;
  riasecAnswers: Record<number, number>;
  openAnswers: OpenAnswers;
  submittedBySub: string;
}): Promise<AssessmentRecord> {
  const periodLabel = input.periodLabel?.trim() || DEFAULT_PERIOD_LABEL;
  const existing = await findAssessmentByNisAndPeriod(input.nis, periodLabel);
  if (existing) {
    throw new DuplicateAssessmentError(existing);
  }

  const computed = computeRiasecResult(input.minatAnswers, input.bakatAnswers, input.riasecAnswers);
  const record: AssessmentRecord = {
    id: randomUUID(),
    periodLabel,
    nis: input.nis,
    nama: input.nama,
    kelas: input.kelas,
    jenisKelamin: input.jenisKelamin,
    hollandCode: computed.hollandCode,
    dominant: computed.dominant,
    minatScores: computed.minatScores,
    bakatScores: computed.bakatScores,
    riasecScores: computed.riasecScores,
    topTalents: computed.topTalents,
    openAnswers: input.openAnswers,
    rawAnswers: {
      minat: input.minatAnswers,
      bakat: input.bakatAnswers,
      riasec: input.riasecAnswers,
    },
    instrumentVersion: computed.instrumentVersion,
    submittedBySub: input.submittedBySub,
    createdAt: new Date().toISOString(),
  };

  // Sinkronkan siswa ke master_students agar penyebut populasi selalu konsisten.
  await upsertMasterStudent({
    nis: input.nis,
    nama: input.nama,
    kelas: input.kelas,
    jenisKelamin: input.jenisKelamin,
    periode: periodLabel,
  });

  const pool = getPgPool();
  if (!pool) {
    memAssessments.unshift(record);
    await deleteAssessmentDraft(input.nis, periodLabel);
    return record;
  }

  await ensureTable("assessments");
  try {
    await pool.query(
      `INSERT INTO riasec.assessments (
        id, period_label, nis, nama, kelas, jenis_kelamin,
        holland_code, dominant, minat_scores, bakat_scores, riasec_scores,
        top_talents, open_answers, raw_answers, instrument_version, submitted_by_sub
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9::jsonb, $10::jsonb, $11::jsonb,
        $12::jsonb, $13::jsonb, $14::jsonb, $15, $16
      )`,
      [
        record.id,
        record.periodLabel,
        record.nis,
        record.nama,
        record.kelas,
        record.jenisKelamin,
        record.hollandCode,
        record.dominant,
        JSON.stringify(record.minatScores),
        JSON.stringify(record.bakatScores),
        JSON.stringify(record.riasecScores),
        JSON.stringify(record.topTalents),
        JSON.stringify(record.openAnswers),
        JSON.stringify(record.rawAnswers),
        record.instrumentVersion,
        record.submittedBySub,
      ],
    );
    await deleteAssessmentDraft(input.nis, periodLabel);
    return record;
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === "23505") {
      const latest = await findAssessmentByNisAndPeriod(input.nis, periodLabel);
      if (latest) throw new DuplicateAssessmentError(latest);
    }
    throw err;
  }
}

export async function listAssessments(periodLabel = DEFAULT_PERIOD_LABEL): Promise<AssessmentRecord[]> {
  const pool = getPgPool();
  if (!pool) {
    const inactiveNis = new Set(
      memStudents
        .filter((s) => (!periodLabel || s.periode === periodLabel) && s.status !== "AKTIF")
        .map((s) => s.nis),
    );
    return memAssessments
      .filter((a) => (!periodLabel || a.periodLabel === periodLabel) && !inactiveNis.has(a.nis))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  await ensureTable("master_students");
  await ensureTable("assessments");
  // Skema lama tanpa kolom status tetap dapat dibaca oleh role yang tidak berhak ALTER.
  // Gunakan aturan yang sama dengan listMasterStudents agar dasbor tidak gagal 42703.
  const inactiveStudentFilter = masterHasStatusColumn
    ? `AND NOT EXISTS (
        SELECT 1 FROM riasec.master_students m
        WHERE m.nis = a.nis AND m.periode = a.period_label AND m.status IS DISTINCT FROM 'AKTIF'
      )`
    : "";
  const res = await pool.query(
    `SELECT a.* FROM riasec.assessments a
     WHERE a.period_label = $1 ${inactiveStudentFilter}
     ORDER BY a.created_at DESC`,
    [periodLabel],
  );
  return res.rows.map(mapAssessmentRow);
}

export async function getBkDashboardData(options?: {
  periodLabel?: string;
  kelas?: string;
}): Promise<BkDashboardData> {
  ensureLocalDemoMemory();
  const periodLabel = options?.periodLabel?.trim() || DEFAULT_PERIOD_LABEL;
  const kelasFilter = options?.kelas?.trim() || "";

  const [students, allAssessments] = await Promise.all([
    listMasterStudents(periodLabel).catch((cause) => { throw new StorageReadError('master_students', cause); }),
    listAssessments(periodLabel).catch((cause) => { throw new StorageReadError('assessments', cause); }),
  ]);

  // Gabungkan populasi unik berdasarkan NIS agar Total = Sudah + Belum selalu konsisten.
  const studentMap = new Map<string, { nis: string; nama: string; kelas: string }>();
  for (const s of students) {
    studentMap.set(s.nis, { nis: s.nis, nama: s.nama, kelas: s.kelas });
  }
  for (const a of allAssessments) {
    if (!studentMap.has(a.nis)) {
      studentMap.set(a.nis, { nis: a.nis, nama: a.nama, kelas: a.kelas });
    }
  }

  const allPopulation = Array.from(studentMap.values());
  const availableClasses = Array.from(new Set(allPopulation.map((s) => s.kelas))).sort((a, b) =>
    a.localeCompare(b, "id"),
  );

  const filteredPopulation = kelasFilter
    ? allPopulation.filter((s) => s.kelas === kelasFilter)
    : allPopulation;
  // Ikuti kelas populasi pada periode ini tanpa menimpa kelas asli di arsip.
  const filteredAssessments = allAssessments
    .map((a) => ({ ...a, kelas: studentMap.get(a.nis)?.kelas ?? a.kelas }))
    .filter((a) => !kelasFilter || a.kelas === kelasFilter);

  const submittedNisSet = new Set(filteredAssessments.map((a) => a.nis));
  const totalSiswa = filteredPopulation.length;
  const sudahAsesmen = filteredPopulation.filter((s) => submittedNisSet.has(s.nis)).length;
  const belumAsesmen = Math.max(0, totalSiswa - sudahAsesmen);
  const participationPct = totalSiswa > 0 ? Math.round((sudahAsesmen / totalSiswa) * 1000) / 10 : 0;

  // Hitung % Belum Asesmen per Kelas (seluruh kelas atau kelas terpilih)
  const classBuckets = new Map<string, { total: number; sudah: number }>();
  for (const s of filteredPopulation) {
    const cur = classBuckets.get(s.kelas) ?? { total: 0, sudah: 0 };
    cur.total += 1;
    if (submittedNisSet.has(s.nis)) cur.sudah += 1;
    classBuckets.set(s.kelas, cur);
  }
  const classProgress: ClassCompletionRow[] = Array.from(classBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b, "id"))
    .map(([kelas, stats]) => {
      const belum = Math.max(0, stats.total - stats.sudah);
      const persenBelum = stats.total > 0 ? Math.round((belum / stats.total) * 1000) / 10 : 0;
      const persenSudah = stats.total > 0 ? Math.round((stats.sudah / stats.total) * 1000) / 10 : 0;
      return {
        kelas,
        totalSiswa: stats.total,
        sudahAsesmen: stats.sudah,
        belumAsesmen: belum,
        persenBelum,
        persenSudah,
      };
    });

  const typeCounts: Record<RiasecCode, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  for (const a of filteredAssessments) {
    typeCounts[a.dominant] = (typeCounts[a.dominant] ?? 0) + 1;
  }

  const isDemo =
    process.env.NODE_ENV !== "production" &&
    students.some((s) => s.id.startsWith("uji-") || s.nis.startsWith("UJI") || s.nis === "demo-student-001");

  return {
    isDemo,
    periodLabel,
    availablePeriods: [DEFAULT_PERIOD_LABEL],
    availableClasses,
    totalSiswa,
    sudahAsesmen,
    belumAsesmen,
    participationPct,
    classProgress,
    typeCounts,
    recentAssessments: filteredAssessments.slice(0, 5),
    assessments: filteredAssessments,
  };
}

export async function getProfilePhoto(subject: string): Promise<{ contentType: string; data: Buffer } | null> {
  const pool = getPgPool();
  if (!pool) {
    const found = memPhotos.get(subject);
    return found ? { contentType: found.contentType, data: found.data } : null;
  }
  await ensureTable("profile_photos");
  const res = await pool.query<{ content_type: string; data: Buffer }>(
    `SELECT content_type, data FROM riasec.profile_photos WHERE subject = $1 LIMIT 1`,
    [subject],
  );
  if (res.rows.length === 0) return null;
  return { contentType: res.rows[0]!.content_type, data: res.rows[0]!.data };
}

export async function saveProfilePhoto(subject: string, contentType: string, data: Buffer): Promise<void> {
  const pool = getPgPool();
  if (!pool) {
    memPhotos.set(subject, { contentType, data, updatedAt: new Date() });
    return;
  }
  await ensureTable("profile_photos");
  await pool.query(
    `INSERT INTO riasec.profile_photos (subject, content_type, data, updated_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (subject) DO UPDATE
     SET content_type = EXCLUDED.content_type, data = EXCLUDED.data, updated_at = NOW()`,
    [subject, contentType, data],
  );
}

export async function deleteProfilePhoto(subject: string): Promise<void> {
  const pool = getPgPool();
  if (!pool) {
    memPhotos.delete(subject);
    return;
  }
  await ensureTable("profile_photos");
  await pool.query(`DELETE FROM riasec.profile_photos WHERE subject = $1`, [subject]);
}

/**
 * Draf pengisian terisolasi: hanya milik siswa terkait dan dapat ditinjau Guru BK berwenang.
 * Tidak pernah dihitung pada hasil final atau statistik dashboard.
 */
export async function findAssessmentDraft(
  nis: string,
  periodLabel = DEFAULT_PERIOD_LABEL,
): Promise<AssessmentDraftRecord | null> {
  const key = `${nis}::${periodLabel}`;
  const pool = getPgPool();
  if (!pool) {
    return memDrafts.get(key) ?? null;
  }
  await ensureTable("assessment_drafts");
  const res = await pool.query<{
    nis: string;
    period_label: string;
    nama: string;
    kelas: string;
    jenis_kelamin: "L" | "P";
    current_step: number;
    minat_answers: Record<number, number>;
    bakat_answers: Record<number, number>;
    riasec_answers: Record<number, number>;
    open_answers: OpenAnswers;
    owner_sub: string;
    updated_at: Date;
  }>(
    `SELECT nis, period_label, nama, kelas, jenis_kelamin, current_step,
            minat_answers, bakat_answers, riasec_answers, open_answers, owner_sub, updated_at
     FROM riasec.assessment_drafts
     WHERE nis = $1 AND period_label = $2 LIMIT 1`,
    [nis, periodLabel],
  );
  if (res.rows.length === 0) return null;
  const r = res.rows[0]!;
  return {
    nis: r.nis,
    periodLabel: r.period_label,
    nama: r.nama,
    kelas: r.kelas,
    jenisKelamin: r.jenis_kelamin,
    currentStep: r.current_step,
    minatAnswers: r.minat_answers,
    bakatAnswers: r.bakat_answers,
    riasecAnswers: r.riasec_answers,
    openAnswers: r.open_answers,
    ownerSub: r.owner_sub,
    updatedAt: r.updated_at.toISOString(),
  };
}

export async function saveAssessmentDraft(input: {
  nis: string;
  periodLabel?: string;
  nama: string;
  kelas: string;
  jenisKelamin: "L" | "P";
  currentStep: number;
  minatAnswers: Record<number, number>;
  bakatAnswers: Record<number, number>;
  riasecAnswers: Record<number, number>;
  openAnswers: OpenAnswers;
  ownerSub: string;
}): Promise<AssessmentDraftRecord> {
  const periodLabel = input.periodLabel?.trim() || DEFAULT_PERIOD_LABEL;
  const record: AssessmentDraftRecord = {
    nis: input.nis,
    periodLabel,
    nama: input.nama,
    kelas: input.kelas,
    jenisKelamin: input.jenisKelamin,
    currentStep: Math.min(6, Math.max(1, Math.trunc(input.currentStep || 1))),
    minatAnswers: input.minatAnswers,
    bakatAnswers: input.bakatAnswers,
    riasecAnswers: input.riasecAnswers,
    openAnswers: input.openAnswers,
    ownerSub: input.ownerSub,
    updatedAt: new Date().toISOString(),
  };
  const pool = getPgPool();
  if (!pool) {
    memDrafts.set(`${input.nis}::${periodLabel}`, record);
    return record;
  }
  await ensureTable("assessment_drafts");
  const res = await pool.query<{ updated_at: Date }>(
    `INSERT INTO riasec.assessment_drafts (
      nis, period_label, nama, kelas, jenis_kelamin, current_step,
      minat_answers, bakat_answers, riasec_answers, open_answers, owner_sub, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6,
      $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11, NOW()
    )
    ON CONFLICT (nis, period_label) DO UPDATE SET
      nama = EXCLUDED.nama,
      kelas = EXCLUDED.kelas,
      jenis_kelamin = EXCLUDED.jenis_kelamin,
      current_step = EXCLUDED.current_step,
      minat_answers = EXCLUDED.minat_answers,
      bakat_answers = EXCLUDED.bakat_answers,
      riasec_answers = EXCLUDED.riasec_answers,
      open_answers = EXCLUDED.open_answers,
      owner_sub = EXCLUDED.owner_sub,
      updated_at = NOW()
    RETURNING updated_at`,
    [
      record.nis,
      record.periodLabel,
      record.nama,
      record.kelas,
      record.jenisKelamin,
      record.currentStep,
      JSON.stringify(record.minatAnswers),
      JSON.stringify(record.bakatAnswers),
      JSON.stringify(record.riasecAnswers),
      JSON.stringify(record.openAnswers),
      record.ownerSub,
    ],
  );
  return { ...record, updatedAt: res.rows[0]?.updated_at.toISOString() ?? record.updatedAt };
}

export async function deleteAssessmentDraft(
  nis: string,
  periodLabel = DEFAULT_PERIOD_LABEL,
): Promise<void> {
  const pool = getPgPool();
  if (!pool) {
    memDrafts.delete(`${nis}::${periodLabel}`);
    return;
  }
  await ensureTable("assessment_drafts");
  await pool.query(`DELETE FROM riasec.assessment_drafts WHERE nis = $1 AND period_label = $2`, [
    nis,
    periodLabel,
  ]);
}

/** Khusus unit test offline. */
export function _resetMemoryStoreForTests(): void {
  memStudents.length = 0;
  memAssessments.length = 0;
  memDrafts.clear();
  memPhotos.clear();
}
