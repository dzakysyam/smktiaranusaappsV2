import { randomBytes } from 'node:crypto';
import { Pool } from 'pg';
import { createDemoSeeds } from './demo-lokal';
import {
  computeTracerSummary,
  isAlumniActive,
  isAlumniSubmitted,
  type ActivityStatus,
  type AlumniRecord,
  type MajorRelevance,
  type TracerAggregateSummary,
} from './tracer-domain';

export type AlumniSubmitResult =
  | { readonly ok: true; readonly record: AlumniRecord }
  | {
      readonly ok: false;
      readonly code: 'NOT_FOUND' | 'ALREADY_SUBMITTED' | 'ACCOUNT_INACTIVE';
      readonly message: string;
    };

export type ImportGraduateInput = {
  readonly alumniId: string;
  readonly fullName: string;
  readonly graduationYear: number;
  readonly major: string;
};

export type AlumniSelfUpdateInput = {
  readonly graduationYear?: number;
  readonly activityStatus: ActivityStatus;
  readonly company?: string | null;
  readonly position?: string | null;
  readonly campus?: string | null;
  readonly studyProgram?: string | null;
  readonly majorRelevance?: MajorRelevance;
  readonly profileUrl?: string | null;
  readonly consentGiven: boolean;
};

export type StaffVerifyInput = {
  readonly alumniId: string;
  readonly activityStatus?: ActivityStatus;
  readonly company?: string | null;
  readonly position?: string | null;
  readonly campus?: string | null;
  readonly studyProgram?: string | null;
  readonly majorRelevance: MajorRelevance;
  readonly relevanceReason: string;
  readonly markVerified: boolean;
  readonly actorName: string;
};

export type ReportPushRecord = {
  readonly version: number;
  readonly period: string;
  readonly status: 'CONFIRMED' | 'PENDING' | 'FAILED';
  readonly message: string;
  readonly pushedAt: string;
  readonly pushedBy: string;
};


/**
 * Penyimpanan Tracer Study in-memory untuk tahap awal pengembangan lokal.
 *
 * shortcut: in-memory store kembali ke seed Data Demo saat restart;
 * migrasikan ke PostgreSQL/Prisma setelah skema produksi Tracer Study disahkan.
 */
export class TracerStore {
  private readonly records = new Map<string, AlumniRecord>();
  private readonly tokenIndex = new Map<string, string>();
  private reportVersion = 0;
  private pushLogs: ReportPushRecord[] = [];

  /** Produksi mulai kosong; data lulusan masuk lewat Impor Lulusan Resmi oleh BK. Uji memberi rekaman sendiri. */
  constructor(seed: readonly AlumniRecord[] = []) {
    for (const item of seed) {
      this.records.set(item.alumniId, item);
      this.tokenIndex.set(item.updateToken, item.alumniId);
    }
  }

  listAll(): readonly AlumniRecord[] {
    return [...this.records.values()].sort((a, b) => {
      if (b.graduationYear !== a.graduationYear) {
        return b.graduationYear - a.graduationYear;
      }
      return a.alumniId.localeCompare(b.alumniId);
    });
  }

  findById(alumniId: string): AlumniRecord | null {
    return this.records.get(alumniId) ?? null;
  }

  /**
   * Siswa yang masuk lewat SSO tetapi belum ada di data impor sekolah tetap mendapat formulir miliknya sendiri.
   * Rekaman awal ditandai BELUM_MERESPONS; data pokok resmi menimpa lewat Impor Lulusan oleh BK.
   */
  ensureStudentRecord(alumniId: string, fullName: string): AlumniRecord {
    const id = alumniId.trim().toUpperCase();
    const existing = this.records.get(id);
    if (existing) return existing;
    this.importGraduates(
      [{ alumniId: id, fullName: fullName.trim() || id, graduationYear: new Date().getFullYear(), major: 'BELUM DIISI' }],
      'SSO Humanis',
    );
    return this.records.get(id)!;
  }

  findByToken(token: string): AlumniRecord | null {
    const id = this.tokenIndex.get(token.trim());
    return id ? (this.records.get(id) ?? null) : null;
  }

  getSummary(filter?: {
    readonly graduationYear?: number | 'ALL';
    readonly major?: string | 'ALL';
  }): TracerAggregateSummary {
    return computeTracerSummary(this.listAll(), filter);
  }

  /**
   * Impor daftar lulusan menggunakan alumniId stabil (bukan nama).
   * Dua alumni dengan nama sama tetap tersimpan terpisah bila alumniId berbeda.
   */
  importGraduates(
    items: readonly ImportGraduateInput[],
    actorName: string,
  ): { created: number; updated: number; records: AlumniRecord[] } {
    const now = new Date().toISOString();
    let created = 0;
    let updated = 0;
    const touched: AlumniRecord[] = [];

    for (const item of items) {
      const id = item.alumniId.trim().toUpperCase();
      const existing = this.records.get(id);

      if (existing) {
        const next: AlumniRecord = {
          ...existing,
          fullName: item.fullName.trim(),
          graduationYear: item.graduationYear,
          major: item.major.trim().toUpperCase(),
          updatedAt: now,
          history: [
            ...existing.history,
            {
              at: now,
              actor: actorName,
              source: 'IMPOR_SEKOLAH',
              summary: 'Pembaruan data pokok lulusan melalui impor resmi.',
            },
          ],
        };
        this.records.set(id, next);
        touched.push(next);
        updated += 1;
      } else {
        const token = `trc-${randomBytes(12).toString('base64url')}`;
        const next: AlumniRecord = {
          alumniId: id,
          fullName: item.fullName.trim(),
          graduationYear: item.graduationYear,
          major: item.major.trim().toUpperCase(),
          updateToken: token,
          activityStatus: 'BELUM_DIKETAHUI',
          verificationStatus: 'BELUM_MERESPONS',
          company: null,
          position: null,
          campus: null,
          studyProgram: null,
          profileUrl: null,
          majorRelevance: 'BELUM_DAPAT_DINILAI',
          relevanceReason: null,
          consentGiven: false,
          consentAt: null,
          dataSource: 'IMPOR_SEKOLAH',
          updatedAt: now,
          verifiedBy: null,
          verifiedAt: null,
          history: [
            {
              at: now,
              actor: actorName,
              source: 'IMPOR_SEKOLAH',
              summary: `Lulusan diimpor dengan ID stabil ${id}.`,
            },
          ],
          isDemo: false,
        };
        this.records.set(id, next);
        this.tokenIndex.set(token, id);
        touched.push(next);
        created += 1;
      }
    }

    return { created, updated, records: touched };
  }

  /**
   * Pembaruan status oleh alumni melalui tautan singkat ramah HP atau SSO Siswa.
   * Mencegah pengisian berulang: 1 alumni hanya dapat mengisi 1 kali kecuali dibuka kuncinya oleh petugas/Kepsek.
   */
  submitAlumniUpdateChecked(token: string, input: AlumniSelfUpdateInput): AlumniSubmitResult {
    const existing = this.findByToken(token);
    if (!existing) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        message: 'Tautan pembaruan tidak valid atau kedaluwarsa.',
      };
    }

    if (!isAlumniActive(existing)) {
      return {
        ok: false,
        code: 'ACCOUNT_INACTIVE',
        message: 'Data alumni sedang dinonaktifkan. Hubungi sekolah untuk mengaktifkan kembali.',
      };
    }

    if (isAlumniSubmitted(existing)) {
      return {
        ok: false,
        code: 'ALREADY_SUBMITTED',
        message:
          'Formulir Tracer Study hanya dapat diisi 1 kali. Data Anda sudah tercatat; hubungi Guru BK atau Admin jika memerlukan pembaruan.',
      };
    }

    const now = new Date().toISOString();
    const nextRelevance: MajorRelevance =
      input.activityStatus === 'BELUM_DIKETAHUI' || input.activityStatus === 'BELUM_BEKERJA_KULIAH'
        ? 'BELUM_DAPAT_DINILAI'
        : (input.majorRelevance ?? existing.majorRelevance);
    const nextYear = input.graduationYear ?? existing.graduationYear;

    const next: AlumniRecord = {
      ...existing,
      graduationYear: nextYear,
      activityStatus: input.activityStatus,
      verificationStatus:
        input.activityStatus === 'BELUM_DIKETAHUI' ? 'BELUM_MERESPONS' : 'BELUM_TERVERIFIKASI',
      company: input.company?.trim() || null,
      position: input.position?.trim() || null,
      campus: input.campus?.trim() || null,
      studyProgram: input.studyProgram?.trim() || null,
      majorRelevance: nextRelevance,
      profileUrl: input.profileUrl?.trim() || null,
      consentGiven: input.consentGiven,
      consentAt: input.consentGiven ? now : existing.consentAt,
      dataSource: 'FORM_ALUMNI',
      updatedAt: now,
      submittedAt: now,
      submissionLocked: true,
      verifiedBy: null,
      verifiedAt: null,
      history: [
        ...existing.history,
        {
          at: now,
          actor: 'Alumni (formulir 1x)',
          source: 'FORM_ALUMNI',
          summary: `Alumni mengisi formulir status kegiatan: ${input.activityStatus} (lulusan ${nextYear}, kesesuaian: ${nextRelevance}). Formulir dikunci otomatis.`,
        },
      ],
    };

    this.records.set(existing.alumniId, next);
    return { ok: true, record: next };
  }

  submitAlumniUpdate(token: string, input: AlumniSelfUpdateInput): AlumniRecord | null {
    const res = this.submitAlumniUpdateChecked(token, input);
    return res.ok ? res.record : null;
  }

  setAlumniStatus(
    alumniId: string,
    opts: { readonly isActive?: boolean; readonly submissionLocked?: boolean },
    actorName: string,
  ): AlumniRecord | null {
    const existing = this.records.get(alumniId);
    if (!existing) return null;
    const now = new Date().toISOString();
    const nextActive = opts.isActive !== undefined ? opts.isActive : isAlumniActive(existing);
    const nextLocked =
      opts.submissionLocked !== undefined ? opts.submissionLocked : existing.submissionLocked;

    const changes: string[] = [];
    if (opts.isActive !== undefined) {
      changes.push(opts.isActive ? 'Status data diaktifkan (AKTIF)' : 'Status data dinonaktifkan (NONAKTIF)');
    }
    if (opts.submissionLocked !== undefined) {
      changes.push(
        opts.submissionLocked
          ? 'Formulir alumni dikunci'
          : 'Kunci pengisian formulir dibuka untuk revisi 1 kali',
      );
    }

    const next: AlumniRecord = {
      ...existing,
      isActive: nextActive,
      submissionLocked: nextLocked,
      updatedAt: now,
      history: [
        ...existing.history,
        {
          at: now,
          actor: actorName,
          source: 'STATUS_AKTIF',
          summary: changes.join('; ') || 'Status diperbarui.',
        },
      ],
    };

    this.records.set(existing.alumniId, next);
    return next;
  }

  /**
   * Verifikasi atau koreksi kesesuaian jurusan oleh petugas berwenang.
   */
  verifyOrCorrect(input: StaffVerifyInput): AlumniRecord | null {
    const existing = this.records.get(input.alumniId);
    if (!existing) {
      return null;
    }

    const now = new Date().toISOString();
    const nextActivity = input.activityStatus ?? existing.activityStatus;
    const nextVerification = input.markVerified
      ? 'TERVERIFIKASI'
      : nextActivity === 'BELUM_DIKETAHUI'
        ? 'BELUM_MERESPONS'
        : 'BELUM_TERVERIFIKASI';

    const next: AlumniRecord = {
      ...existing,
      activityStatus: nextActivity,
      verificationStatus: nextVerification,
      company: input.company !== undefined ? input.company?.trim() || null : existing.company,
      position: input.position !== undefined ? input.position?.trim() || null : existing.position,
      campus: input.campus !== undefined ? input.campus?.trim() || null : existing.campus,
      studyProgram:
        input.studyProgram !== undefined ? input.studyProgram?.trim() || null : existing.studyProgram,
      majorRelevance: input.majorRelevance,
      relevanceReason: input.relevanceReason.trim() || null,
      dataSource: input.markVerified ? existing.dataSource : 'KANDIDAT_PETUGAS',
      updatedAt: now,
      verifiedBy: input.markVerified ? input.actorName : null,
      verifiedAt: input.markVerified ? now : null,
      history: [
        ...existing.history,
        {
          at: now,
          actor: input.actorName,
          source: input.markVerified ? 'VERIFIKASI_PETUGAS' : 'KANDIDAT_PETUGAS',
          summary: input.markVerified
            ? `Diverifikasi (${nextActivity}, kesesuaian: ${input.majorRelevance}).`
            : `Kandidat/koreksi dicatat (${nextActivity}, belum terverifikasi).`,
        },
      ],
    };

    this.records.set(existing.alumniId, next);
    return next;
  }

  nextReportVersion(): number {
    this.reportVersion += 1;
    return this.reportVersion;
  }

  recordPush(entry: ReportPushRecord): void {
    this.pushLogs = [entry, ...this.pushLogs].slice(0, 20);
  }

  listPushLogs(): readonly ReportPushRecord[] {
    return this.pushLogs;
  }
}

const globalStore = globalThis as typeof globalThis & {
  __tracerStore?: TracerStore;
  __tracerPgPool?: Pool | null;
  __tracerDbReady?: Promise<void>;
};

function getPgPool(): Pool | null {
  if (globalStore.__tracerPgPool !== undefined) {
    return globalStore.__tracerPgPool;
  }
  const raw = process.env.DATABASE_URL?.trim() || process.env.DIRECT_URL?.trim();
  if (!raw) {
    globalStore.__tracerPgPool = null;
    return null;
  }
  const clean = raw.replace(/([?&])schema=[^&]+(&|$)/, (_, p1: string, p2: string) => (p2 === '&' ? p1 : '')).replace(/\?$/, '');
  const isRemote = !/127\.0\.0\.1|localhost/i.test(clean);
  globalStore.__tracerPgPool = new Pool({
    connectionString: clean,
    max: 5,
    ssl: isRemote ? { rejectUnauthorized: false } : undefined,
  });
  return globalStore.__tracerPgPool;
}

async function ensureTracerTables(pool: Pool): Promise<void> {
  if (!globalStore.__tracerDbReady) {
    globalStore.__tracerDbReady = (async () => {
      const catalog = await pool.query<{
        has_schema: boolean; has_alumni: boolean; has_logs: boolean;
      }>(`SELECT to_regnamespace('tracer') IS NOT NULL AS has_schema,
                to_regclass('tracer.alumni_records') IS NOT NULL AS has_alumni,
                to_regclass('tracer.report_push_logs') IS NOT NULL AS has_logs`);
      const state = catalog.rows[0]!;
      if (!state.has_schema) await pool.query('CREATE SCHEMA tracer');
      if (!state.has_alumni) await pool.query(`
        CREATE TABLE IF NOT EXISTS tracer.alumni_records (
          alumni_id TEXT PRIMARY KEY,
          update_token TEXT UNIQUE NOT NULL,
          record_json JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      if (!state.has_logs) await pool.query(`
        CREATE TABLE IF NOT EXISTS tracer.report_push_logs (
          id SERIAL PRIMARY KEY,
          version INTEGER NOT NULL,
          payload JSONB NOT NULL,
          pushed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
    })().catch((err) => {
      globalStore.__tracerDbReady = undefined;
      throw err;
    });
  }
  await globalStore.__tracerDbReady;
}

export async function persistTracerRecords(records: readonly AlumniRecord[]): Promise<void> {
  if (records.length === 0) return;
  const pool = getPgPool();
  if (!pool) return;
  await ensureTracerTables(pool);
  for (const r of records) {
    await pool.query(
      `INSERT INTO tracer.alumni_records (alumni_id, update_token, record_json, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (alumni_id) DO UPDATE SET
         update_token = EXCLUDED.update_token,
         record_json = EXCLUDED.record_json,
         updated_at = NOW()`,
      [r.alumniId, r.updateToken, JSON.stringify(r)],
    );
  }
}

export async function persistTracerPushLog(entry: ReportPushRecord): Promise<void> {
  const pool = getPgPool();
  if (!pool) return;
  await ensureTracerTables(pool);
  await pool.query(
    `INSERT INTO tracer.report_push_logs (version, payload, pushed_at) VALUES ($1, $2::jsonb, NOW())`,
    [entry.version, JSON.stringify(entry)],
  );
}

export function getTracerStore(): TracerStore {
  if (!globalStore.__tracerStore) {
    const useDemo = process.env.NODE_ENV !== 'production' && process.env.TRACER_LOCAL_DEMO === '1';
    globalStore.__tracerStore = new TracerStore(useDemo ? createDemoSeeds() : []);
  }
  return globalStore.__tracerStore;
}

/**
 * Mengembalikan store yang tersinkron dengan PostgreSQL (Neon) bila DATABASE_URL tersedia.
 * Memastikan data impor lulusan, pembaruan alumni, dan verifikasi tidak hilang antar-lambda Vercel.
 */
export async function getReadyTracerStore(): Promise<TracerStore> {
  if (globalStore.__tracerStore && process.env.NODE_ENV === 'test') {
    return globalStore.__tracerStore;
  }
  const pool = getPgPool();
  if (!pool) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('DATABASE_URL belum dikonfigurasi pada lingkungan produksi Tracer Study.');
    }
    return getTracerStore();
  }
  await ensureTracerTables(pool);
  const [recRes, logRes] = await Promise.all([
    pool.query<{ record_json: AlumniRecord }>('SELECT record_json FROM tracer.alumni_records'),
    pool.query<{ payload: ReportPushRecord }>(
      'SELECT payload FROM tracer.report_push_logs ORDER BY version DESC, id DESC LIMIT 20',
    ),
  ]);
  const store = new TracerStore(recRes.rows.map((r) => r.record_json));
  for (const row of [...logRes.rows].reverse()) {
    store.recordPush(row.payload);
  }
  const maxVer = logRes.rows.reduce((m, r) => Math.max(m, r.payload?.version ?? 0), 0);
  for (let i = 0; i < maxVer; i++) store.nextReportVersion();
  globalStore.__tracerStore = store;
  return store;
}
