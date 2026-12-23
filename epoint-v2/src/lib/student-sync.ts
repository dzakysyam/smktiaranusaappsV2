import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";

export type SyncStudentPayload = {
  readonly studentId?: string;
  readonly nis: string;
  readonly previousNis?: string | null;
  readonly nisn: string | null;
  readonly nama: string;
  readonly namaKelas: string;
  readonly jurusan: "MPLB" | "TJKT";
  readonly jenisKelamin: "L" | "P";
  readonly status: "AKTIF" | "NONAKTIF" | "LULUS" | "PINDAH" | "KELUAR";
  readonly tahunLulus: string | null;
};

export type OutboxPortal = "presta" | "riasec" | "sentra" | "eraport";
export type OutboxStatus = "PENDING" | "SYNCED" | "FAILED" | "CANCELLED";

export type PortalSyncResult = {
  readonly portal: OutboxPortal;
  readonly status: "SYNCED" | "SKIPPED" | "FAILED";
  readonly count: number;
  readonly pendingCount?: number;
  readonly failedCount?: number;
  readonly error?: string;
};

export type SyncReport = {
  readonly syncedAt: string;
  readonly totalStudents: number;
  readonly pendingCount?: number;
  readonly failedCount?: number;
  readonly portals: readonly PortalSyncResult[];
};

export type OutboxRecord = {
  id: string;
  eventId: string;
  sequence: number;
  nis: string;
  portal: OutboxPortal;
  action: string;
  payload: SyncStudentPayload & { eventId?: string; sequence?: number };
  status: OutboxStatus;
  attempts: number;
  lastError: string | null;
  lastAttemptAt: Date | null;
  nextRetryAt: Date | null;
  syncedAt: Date | null;
  actorSub: string;
  actorNama: string;
  createdAt: Date;
  updatedAt: Date;
};

export interface StudentSyncOutboxStore {
  enqueue(entries: readonly { eventId: string; nis: string; portal: OutboxPortal; payload: SyncStudentPayload; actorSub: string; actorNama: string }[]): Promise<OutboxRecord[]>;
  listActionable(now: Date, force: boolean, limit?: number): Promise<OutboxRecord[]>;
  maxSyncedSequence(nis: string, portal: OutboxPortal): Promise<number>;
  markSynced(ids: readonly string[], syncedAt: Date): Promise<void>;
  markCancelled(ids: readonly string[], reason: string): Promise<void>;
  markFailed(ids: readonly string[], attempts: number, error: string, now: Date, nextRetryAt: Date): Promise<void>;
  summaryCounts(): Promise<{ pending: number; failed: number; lastSyncedAt: Date | null; portalErrors: Partial<Record<OutboxPortal, { failed: number; pending: number; lastError: string | null }>> }>;
}

const PORTALS: readonly OutboxPortal[] = ["presta", "riasec", "sentra", "eraport"];

export class MemoryStudentSyncOutboxStore implements StudentSyncOutboxStore {
  private seq = 0;
  readonly rows: OutboxRecord[] = [];

  async enqueue(entries: readonly { eventId: string; nis: string; portal: OutboxPortal; payload: SyncStudentPayload; actorSub: string; actorNama: string }[]): Promise<OutboxRecord[]> {
    const inserted: OutboxRecord[] = [];
    for (const e of entries) {
      const existing = this.rows.find((r) => r.eventId === e.eventId);
      if (existing) continue;
      this.seq += 1;
      const now = new Date();
      const rec: OutboxRecord = {
        id: randomUUID(),
        eventId: e.eventId,
        sequence: this.seq,
        nis: e.nis,
        portal: e.portal,
        action: "UPSERT",
        payload: { ...e.payload, eventId: e.eventId, sequence: this.seq },
        status: "PENDING",
        attempts: 0,
        lastError: null,
        lastAttemptAt: null,
        nextRetryAt: null,
        syncedAt: null,
        actorSub: e.actorSub,
        actorNama: e.actorNama,
        createdAt: now,
        updatedAt: now,
      };
      this.rows.push(rec);
      inserted.push(rec);
    }
    return inserted;
  }

  async listActionable(now: Date, force: boolean, limit = 500): Promise<OutboxRecord[]> {
    return this.rows
      .filter((r) => r.status === "PENDING" || (r.status === "FAILED" && (force || !r.nextRetryAt || r.nextRetryAt <= now)))
      .sort((a, b) => a.sequence - b.sequence)
      .slice(0, limit);
  }

  async maxSyncedSequence(nis: string, portal: OutboxPortal): Promise<number> {
    let max = 0;
    for (const r of this.rows) {
      if (r.nis === nis && r.portal === portal && r.status === "SYNCED" && r.sequence > max) max = r.sequence;
    }
    return max;
  }

  async markSynced(ids: readonly string[], syncedAt: Date): Promise<void> {
    const set = new Set(ids);
    for (const r of this.rows) {
      if (!set.has(r.id)) continue;
      r.status = "SYNCED";
      r.attempts += 1;
      r.lastError = null;
      r.lastAttemptAt = syncedAt;
      r.nextRetryAt = null;
      r.syncedAt = syncedAt;
      r.updatedAt = syncedAt;
    }
  }

  async markCancelled(ids: readonly string[], reason: string): Promise<void> {
    const set = new Set(ids);
    const now = new Date();
    for (const r of this.rows) {
      if (!set.has(r.id)) continue;
      r.status = "CANCELLED";
      r.lastError = reason;
      r.updatedAt = now;
    }
  }

  async markFailed(ids: readonly string[], attempts: number, error: string, now: Date, nextRetryAt: Date): Promise<void> {
    const set = new Set(ids);
    for (const r of this.rows) {
      if (!set.has(r.id)) continue;
      r.status = "FAILED";
      r.attempts = attempts;
      r.lastError = error.slice(0, 180);
      r.lastAttemptAt = now;
      r.nextRetryAt = nextRetryAt;
      r.updatedAt = now;
    }
  }

  async summaryCounts() {
    let pending = 0;
    let failed = 0;
    let lastSyncedAt: Date | null = null;
    const portalErrors: Partial<Record<OutboxPortal, { failed: number; pending: number; lastError: string | null }>> = {};
    for (const r of this.rows) {
      if (r.status === "PENDING") pending += 1;
      if (r.status === "FAILED") failed += 1;
      if (r.status === "SYNCED" && r.syncedAt && (!lastSyncedAt || r.syncedAt > lastSyncedAt)) lastSyncedAt = r.syncedAt;
      if (r.status === "PENDING" || r.status === "FAILED") {
        const cur = portalErrors[r.portal] ?? { failed: 0, pending: 0, lastError: null };
        if (r.status === "FAILED") { cur.failed += 1; cur.lastError = r.lastError; }
        else cur.pending += 1;
        portalErrors[r.portal] = cur;
      }
    }
    return { pending, failed, lastSyncedAt, portalErrors };
  }
}

class PrismaStudentSyncOutboxStore implements StudentSyncOutboxStore {
  async enqueue(entries: readonly { eventId: string; nis: string; portal: OutboxPortal; payload: SyncStudentPayload; actorSub: string; actorNama: string }[]): Promise<OutboxRecord[]> {
    const inserted: OutboxRecord[] = [];
    for (const e of entries) {
      const row = await prisma.studentSyncOutbox.upsert({
        where: { eventId: e.eventId },
        create: {
          eventId: e.eventId,
          nis: e.nis,
          portal: e.portal,
          action: "UPSERT",
          payload: e.payload as unknown as object,
          status: "PENDING",
          actorSub: e.actorSub,
          actorNama: e.actorNama,
        },
        update: {},
      });
      inserted.push({
        ...row,
        portal: row.portal as OutboxPortal,
        status: row.status as OutboxStatus,
        payload: { ...(row.payload as unknown as SyncStudentPayload), eventId: row.eventId, sequence: row.sequence },
      });
    }
    return inserted;
  }

  async listActionable(now: Date, force: boolean, limit = 500): Promise<OutboxRecord[]> {
    const rows = await prisma.studentSyncOutbox.findMany({
      where: force
        ? { status: { in: ["PENDING", "FAILED"] } }
        : {
            OR: [
              { status: "PENDING" },
              { status: "FAILED", OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }] },
            ],
          },
      orderBy: { sequence: "asc" },
      take: limit,
    });
    return rows.map((row) => ({
      ...row,
      portal: row.portal as OutboxPortal,
      status: row.status as OutboxStatus,
      payload: { ...(row.payload as unknown as SyncStudentPayload), eventId: row.eventId, sequence: row.sequence },
    }));
  }

  async maxSyncedSequence(nis: string, portal: OutboxPortal): Promise<number> {
    const agg = await prisma.studentSyncOutbox.aggregate({
      where: { nis, portal, status: "SYNCED" },
      _max: { sequence: true },
    });
    return agg._max.sequence ?? 0;
  }

  async markSynced(ids: readonly string[], syncedAt: Date): Promise<void> {
    if (ids.length === 0) return;
    await prisma.studentSyncOutbox.updateMany({
      where: { id: { in: [...ids] } },
      data: { status: "SYNCED", attempts: { increment: 1 }, lastError: null, lastAttemptAt: syncedAt, nextRetryAt: null, syncedAt },
    });
  }

  async markCancelled(ids: readonly string[], reason: string): Promise<void> {
    if (ids.length === 0) return;
    await prisma.studentSyncOutbox.updateMany({
      where: { id: { in: [...ids] } },
      data: { status: "CANCELLED", lastError: reason.slice(0, 180) },
    });
  }

  async markFailed(ids: readonly string[], attempts: number, error: string, now: Date, nextRetryAt: Date): Promise<void> {
    if (ids.length === 0) return;
    await prisma.studentSyncOutbox.updateMany({
      where: { id: { in: [...ids] } },
      data: { status: "FAILED", attempts, lastError: error.slice(0, 180), lastAttemptAt: now, nextRetryAt },
    });
  }

  async summaryCounts() {
    const [pending, failed, lastRow, activeErrors] = await Promise.all([
      prisma.studentSyncOutbox.count({ where: { status: "PENDING" } }),
      prisma.studentSyncOutbox.count({ where: { status: "FAILED" } }),
      prisma.studentSyncOutbox.findFirst({ where: { status: "SYNCED" }, orderBy: { syncedAt: "desc" }, select: { syncedAt: true } }),
      prisma.studentSyncOutbox.findMany({
        where: { status: { in: ["PENDING", "FAILED"] } },
        orderBy: { sequence: "desc" },
        take: 100,
        select: { portal: true, status: true, lastError: true },
      }),
    ]);
    const portalErrors: Partial<Record<OutboxPortal, { failed: number; pending: number; lastError: string | null }>> = {};
    for (const r of activeErrors) {
      const p = r.portal as OutboxPortal;
      const cur = portalErrors[p] ?? { failed: 0, pending: 0, lastError: null };
      if (r.status === "FAILED") {
        cur.failed += 1;
        if (!cur.lastError && r.lastError) cur.lastError = r.lastError;
      } else {
        cur.pending += 1;
      }
      portalErrors[p] = cur;
    }
    return { pending, failed, lastSyncedAt: lastRow?.syncedAt ?? null, portalErrors };
  }
}

export const defaultOutboxStore = new PrismaStudentSyncOutboxStore();

export type PortalDispatcher = {
  presta: (students: readonly (SyncStudentPayload & { eventId?: string; sequence?: number })[]) => Promise<PortalSyncResult>;
  riasec: (students: readonly (SyncStudentPayload & { eventId?: string; sequence?: number })[]) => Promise<PortalSyncResult>;
  sentra: (students: readonly (SyncStudentPayload & { eventId?: string; sequence?: number })[], actorSub: string) => Promise<PortalSyncResult>;
  eraport: (students: readonly (SyncStudentPayload & { eventId?: string; sequence?: number })[]) => Promise<PortalSyncResult>;
};

type SyncActor = {
  readonly sub: string;
  readonly name: string;
  readonly role: string;
};

const MAX_RETRIES = 3;

export function parseClassParts(namaKelas: string, fallbackJurusan: "MPLB" | "TJKT") {
  const cleaned = namaKelas.trim().replace(/\s+/g, " ").toUpperCase();
  let tingkat = 10;
  if (/^(XII|12)\b/.test(cleaned)) tingkat = 12;
  else if (/^(XI|11)\b/.test(cleaned)) tingkat = 11;
  else if (/^(X|10)\b/.test(cleaned)) tingkat = 10;

  const jurusan: "MPLB" | "TJKT" = cleaned.includes("TJKT")
    ? "TJKT"
    : cleaned.includes("MPLB")
      ? "MPLB"
      : fallbackJurusan;

  const rombelMatch = cleaned.match(/(\d+)\s*$/);
  const rombel = rombelMatch ? rombelMatch[1]! : "1";
  const now = new Date();
  const baseYear = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  const angkatan = baseYear - (tingkat - 10);

  return { tingkat, jurusan, rombel, angkatan };
}

function mapPrestaStatus(status: SyncStudentPayload["status"]): "AKTIF" | "LULUS" | "KELUAR" {
  if (status === "AKTIF") return "AKTIF";
  if (status === "LULUS") return "LULUS";
  return "KELUAR";
}

function mapSentraStatus(status: SyncStudentPayload["status"]): string {
  if (status === "AKTIF") return "AKTIF";
  if (status === "LULUS") return "LULUS";
  if (status === "PINDAH") return "PINDAH";
  return "KELUAR";
}

function currentAcademicPeriod(): string {
  const now = new Date();
  const startYear = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return `${startYear}/${startYear + 1}`;
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (/does not exist|permission denied|syntax error/i.test(msg)) {
        throw err;
      }
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 150 * Math.pow(2, attempt - 1)));
      }
    }
  }
  throw lastErr;
}

async function schemaTableExists(schema: string, table: string): Promise<boolean> {
  const rows = await prisma.$queryRaw<Array<{ exists: boolean }>>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = ${schema} AND table_name = ${table}
    ) AS "exists"
  `;
  return Boolean(rows[0]?.exists);
}

async function syncToPresta(students: readonly SyncStudentPayload[]): Promise<PortalSyncResult> {
  const ready = (await schemaTableExists("presta", "siswa")) && (await schemaTableExists("presta", "kelas"));
  if (!ready) return { portal: "presta", status: "SKIPPED", count: 0, error: "Skema presta belum tersedia." };

  let count = 0;
  await withRetry(async () => {
    count = 0;
    const classIdCache = new Map<string, string>();
    for (const s of students) {
      const key = s.namaKelas.trim();
      let kelasId = classIdCache.get(key);
      if (!kelasId) {
        const existing = await prisma.$queryRaw<Array<{ id: string }>>`
          SELECT id::text FROM presta.kelas WHERE lower(nama) = lower(${key}) LIMIT 1
        `;
        if (existing[0]?.id) {
          kelasId = existing[0].id;
        } else {
          const newId = randomUUID();
          await prisma.$executeRaw`
            INSERT INTO presta.kelas (id, nama, aktif) VALUES (${newId}::uuid, ${key}, true)
            ON CONFLICT DO NOTHING
          `;
          const re = await prisma.$queryRaw<Array<{ id: string }>>`
            SELECT id::text FROM presta.kelas WHERE lower(nama) = lower(${key}) LIMIT 1
          `;
          kelasId = re[0]?.id;
        }
        if (kelasId) classIdCache.set(key, kelasId);
      }

      const pStatus = mapPrestaStatus(s.status);
      if (s.previousNis && s.previousNis !== s.nis) {
        await prisma.$executeRaw`
          UPDATE presta.siswa SET nis = ${s.nis}, updated_at = NOW()
          WHERE nis = ${s.previousNis}
            AND NOT EXISTS (SELECT 1 FROM presta.siswa WHERE nis = ${s.nis})
        `;
      }
      const stuId = randomUUID();
      await prisma.$executeRaw`
        INSERT INTO presta.siswa (id, nis, nama, jenis_kelamin, status, kelas_id, created_at, updated_at)
        VALUES (${stuId}::uuid, ${s.nis}, ${s.nama}, ${s.jenisKelamin}, ${pStatus}::presta."StatusSiswa", ${kelasId ?? null}::uuid, NOW(), NOW())
        ON CONFLICT (nis) DO UPDATE SET
          nama = EXCLUDED.nama,
          jenis_kelamin = EXCLUDED.jenis_kelamin,
          status = EXCLUDED.status,
          kelas_id = COALESCE(EXCLUDED.kelas_id, presta.siswa.kelas_id),
          updated_at = NOW()
      `;
      count += 1;
    }
  });
  return { portal: "presta", status: "SYNCED", count };
}

async function syncToRiasec(students: readonly SyncStudentPayload[]): Promise<PortalSyncResult> {
  const ready = await schemaTableExists("riasec", "master_students");
  if (!ready) return { portal: "riasec", status: "SKIPPED", count: 0, error: "Skema riasec belum tersedia." };

  const periode = currentAcademicPeriod();
  let count = 0;
  await withRetry(async () => {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE riasec.master_students ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'AKTIF'`,
    ).catch(() => {});
    const statusCol = await prisma.$queryRaw<Array<{ exists: boolean }>>`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'riasec' AND table_name = 'master_students' AND column_name = 'status'
      ) AS "exists"
    `;
    const hasStatusCol = Boolean(statusCol[0]?.exists);
    count = 0;
    for (const s of students) {
      if (s.previousNis && s.previousNis !== s.nis) {
        await prisma.$executeRaw`
          UPDATE riasec.master_students SET nis = ${s.nis}
          WHERE nis = ${s.previousNis} AND periode = ${periode}
            AND NOT EXISTS (SELECT 1 FROM riasec.master_students WHERE nis = ${s.nis} AND periode = ${periode})
        `;
      }
      const id = `master-${s.nis}`;
      if (hasStatusCol) {
        await prisma.$executeRaw`
          INSERT INTO riasec.master_students (id, nis, nama, kelas, jenis_kelamin, periode, status, created_at)
          VALUES (${id}, ${s.nis}, ${s.nama}, ${s.namaKelas}, ${s.jenisKelamin}, ${periode}, ${s.status}, NOW())
          ON CONFLICT (nis, periode) DO UPDATE SET
            nama = EXCLUDED.nama,
            kelas = EXCLUDED.kelas,
            jenis_kelamin = EXCLUDED.jenis_kelamin,
            status = EXCLUDED.status
        `;
      } else {
        await prisma.$executeRaw`
          INSERT INTO riasec.master_students (id, nis, nama, kelas, jenis_kelamin, periode, created_at)
          VALUES (${id}, ${s.nis}, ${s.nama}, ${s.namaKelas}, ${s.jenisKelamin}, ${periode}, NOW())
          ON CONFLICT (nis, periode) DO UPDATE SET
            nama = EXCLUDED.nama,
            kelas = EXCLUDED.kelas,
            jenis_kelamin = EXCLUDED.jenis_kelamin
        `;
      }
      count += 1;
    }
  });
  return { portal: "riasec", status: "SYNCED", count };
}

async function syncToSentra(
  students: readonly SyncStudentPayload[],
  actorSub: string,
): Promise<PortalSyncResult> {
  const ready = await schemaTableExists("sentra", "Student");
  if (!ready) return { portal: "sentra", status: "SKIPPED", count: 0, error: "Skema sentra belum tersedia." };

  let count = 0;
  await withRetry(async () => {
    count = 0;
    for (const s of students) {
      const parts = parseClassParts(s.namaKelas, s.jurusan);
      const sentraStatus = mapSentraStatus(s.status);
      if (s.previousNis && s.previousNis !== s.nis) {
        await prisma.$executeRaw`
          UPDATE sentra."Student" SET nis = ${s.nis}, "updatedAt" = NOW()
          WHERE nis = ${s.previousNis}
            AND NOT EXISTS (SELECT 1 FROM sentra."Student" WHERE nis = ${s.nis})
        `;
      }
      const newId = randomUUID();
      await prisma.$executeRaw`
        INSERT INTO sentra."Student" (
          id, nis, nisn, nama, "jenisKelamin", angkatan, jurusan, tingkat, rombel, status, "createdBy", "updatedBy", "createdAt", "updatedAt"
        )
        VALUES (
          ${newId}, ${s.nis}, ${s.nisn}, ${s.nama}, ${s.jenisKelamin}, ${parts.angkatan},
          ${parts.jurusan}, ${parts.tingkat}, ${parts.rombel}, ${sentraStatus},
          ${actorSub}, ${actorSub}, NOW(), NOW()
        )
        ON CONFLICT (nis) DO UPDATE SET
          nisn = COALESCE(EXCLUDED.nisn, sentra."Student".nisn),
          nama = EXCLUDED.nama,
          "jenisKelamin" = EXCLUDED."jenisKelamin",
          jurusan = EXCLUDED.jurusan,
          tingkat = EXCLUDED.tingkat,
          rombel = EXCLUDED.rombel,
          status = EXCLUDED.status,
          "updatedBy" = EXCLUDED."updatedBy",
          "updatedAt" = NOW()
      `;
      count += 1;
    }
  });
  return { portal: "sentra", status: "SYNCED", count };
}

async function syncToEraport(
  students: readonly (SyncStudentPayload & { eventId?: string; sequence?: number })[],
): Promise<PortalSyncResult> {
  const baseUrl = process.env.ERAPORT_SYNC_URL?.trim().replace(/\/$/, "");
  const secret = process.env.ERAPORT_SYNC_SECRET?.trim();
  if (!baseUrl || !secret) {
    return {
      portal: "eraport",
      status: "SKIPPED",
      count: 0,
      error: "Konfigurasi ERAPORT_SYNC_URL belum diatur.",
    };
  }

  let count = 0;
  await withRetry(async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10_000);
    try {
      const res = await fetch(`${baseUrl}/api/v1/integrasi/sinkron-siswa`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${secret}`,
        },
        body: JSON.stringify({
          students: students.map((s) => ({
            ...(s.eventId ? { eventId: s.eventId } : {}),
            ...(typeof s.sequence === "number" ? { sequence: s.sequence } : {}),
            ...(s.previousNis ? { previousNis: s.previousNis } : {}),
            nis: s.nis,
            nisn: s.nisn,
            nama: s.nama,
            namaKelas: s.namaKelas,
            status: s.status,
          })),
        }),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        const msg = `HTTP ${res.status}`;
        if (res.status >= 400 && res.status < 500) {
          throw new Error(`permission denied: ${msg}`);
        }
        throw new Error(`eRapor sync gagal (${msg})`);
      }
      const data = (await res.json().catch(() => null)) as {
        dipetakan?: number;
        duplikat?: number;
        ditolak?: number;
        alasanDitolak?: Array<{ nis?: string; alasan?: string }>;
      } | null;
      if (!data || typeof data.dipetakan !== "number") {
        throw new Error("Respons sinkronisasi eRapor tidak valid.");
      }
      if (typeof data.ditolak === "number" && data.ditolak > 0) {
        const alasan = data.alasanDitolak?.[0]?.alasan ?? "Baris siswa ditolak oleh eRapor.";
        throw new Error(`eRapor menolak ${data.ditolak} baris: ${alasan}`);
      }
      count = data.dipetakan + (typeof data.duplikat === "number" ? data.duplikat : 0);
    } finally {
      clearTimeout(timer);
    }
  });
  return { portal: "eraport", status: "SYNCED", count };
}

const defaultDispatcher: PortalDispatcher = {
  presta: (s) => syncToPresta(s),
  riasec: (s) => syncToRiasec(s),
  sentra: (s, actorSub) => syncToSentra(s, actorSub),
  eraport: (s) => syncToEraport(s),
};

async function runPortalDispatch(
  portal: OutboxPortal,
  students: readonly (SyncStudentPayload & { eventId?: string; sequence?: number })[],
  actorSub: string,
  dispatcher: PortalDispatcher,
): Promise<PortalSyncResult> {
  if (portal === "presta") return dispatcher.presta(students);
  if (portal === "riasec") return dispatcher.riasec(students);
  if (portal === "sentra") return dispatcher.sentra(students, actorSub);
  return dispatcher.eraport(students);
}

export async function replayStudentSyncOutbox(
  actor: SyncActor,
  opts: { force?: boolean; batchId?: string } = {},
  deps: { store?: StudentSyncOutboxStore; dispatcher?: PortalDispatcher } = {},
): Promise<SyncReport> {
  const store = deps.store ?? defaultOutboxStore;
  const dispatcher = deps.dispatcher ?? defaultDispatcher;
  const now = new Date();
  const syncedAt = now.toISOString();
  const actionable = await store.listActionable(now, Boolean(opts.force), 500);

  const byPortal = new Map<OutboxPortal, OutboxRecord[]>();
  for (const p of PORTALS) byPortal.set(p, []);

  for (const rec of actionable) {
    const maxSynced = await store.maxSyncedSequence(rec.nis, rec.portal);
    if (rec.sequence <= maxSynced) {
      await store.markCancelled([rec.id], "Digantikan oleh event sinkronisasi yang lebih baru.");
      continue;
    }
    byPortal.get(rec.portal)?.push(rec);
  }

  const portals: PortalSyncResult[] = [];
  const uniqueNis = new Set<string>();

  for (const portal of PORTALS) {
    const rows = byPortal.get(portal) ?? [];
    if (rows.length === 0) continue;

    // Keep only latest sequence per NIS in this portal batch; supersede older queued ones
    const latestByNis = new Map<string, OutboxRecord>();
    const supersededIds: string[] = [];
    for (const r of rows) {
      uniqueNis.add(r.nis);
      const prev = latestByNis.get(r.nis);
      if (prev) supersededIds.push(prev.id);
      latestByNis.set(r.nis, r);
    }
    const latestRows = [...latestByNis.values()];
    const payloads = latestRows.map((r) => ({ ...r.payload, eventId: r.eventId, sequence: r.sequence }));

    try {
      const res = await runPortalDispatch(portal, payloads, actor.sub, dispatcher);
      if (res.status === "SYNCED") {
        await store.markSynced(latestRows.map((r) => r.id), now);
        if (supersededIds.length > 0) {
          await store.markCancelled(supersededIds, "Digantikan oleh event sinkronisasi yang lebih baru.");
        }
      } else if (res.status === "FAILED") {
        const maxAttempt = Math.max(0, ...latestRows.map((r) => r.attempts)) + 1;
        const backoffMs = Math.min(30 * 60_000, 30_000 * Math.pow(2, maxAttempt - 1));
        await store.markFailed(
          latestRows.map((r) => r.id),
          maxAttempt,
          res.error ?? "Sinkronisasi portal gagal.",
          now,
          new Date(now.getTime() + backoffMs),
        );
      }
      portals.push(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message.slice(0, 180) : "Kegagalan sinkronisasi tidak diketahui.";
      const maxAttempt = Math.max(0, ...latestRows.map((r) => r.attempts)) + 1;
      const backoffMs = Math.min(30 * 60_000, 30_000 * Math.pow(2, maxAttempt - 1));
      await store.markFailed(
        latestRows.map((r) => r.id),
        maxAttempt,
        msg,
        now,
        new Date(now.getTime() + backoffMs),
      );
      portals.push({ portal, status: "FAILED", count: 0, error: msg });
    }
  }

  const summary = await store.summaryCounts();
  return {
    syncedAt,
    totalStudents: uniqueNis.size,
    pendingCount: summary.pending,
    failedCount: summary.failed,
    portals,
  };
}

export async function syncWithOutbox(
  students: readonly (SyncStudentPayload & { eventId?: string })[],
  actor: SyncActor,
  deps: { store?: StudentSyncOutboxStore; dispatcher?: PortalDispatcher; batchId?: string } = {},
): Promise<SyncReport> {
  const store = deps.store ?? defaultOutboxStore;
  const batchId = deps.batchId ?? randomUUID();
  const entries = students.flatMap((s) =>
    PORTALS.map((portal) => ({
      eventId: s.eventId ? `${s.eventId}::${portal}` : `${s.nis}::${portal}::${batchId}`,
      nis: s.nis,
      portal,
      payload: s,
      actorSub: actor.sub,
      actorNama: actor.name,
    })),
  );
  await store.enqueue(entries);
  const report = await replayStudentSyncOutbox(actor, { force: true, batchId }, deps);
  return { ...report, totalStudents: students.length };
}

type PrismaTxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/**
 * Mencatat event outbox di dalam transaksi Prisma yang sama dengan mutasi siswa (atomik).
 */
export async function enqueueStudentSyncOutboxTx(
  tx: PrismaTxClient,
  students: readonly (SyncStudentPayload & { eventId?: string })[],
  actor: SyncActor,
): Promise<string> {
  const batchId = randomUUID();
  if (students.length === 0) return batchId;
  const rows = students.flatMap((s) =>
    PORTALS.map((portal) => ({
      eventId: s.eventId ? `${s.eventId}::${portal}` : `${s.studentId ?? s.nis}::${portal}::${batchId}`,
      nis: s.nis,
      portal,
      action: "UPSERT",
      payload: s as unknown as object,
      status: "PENDING",
      actorSub: actor.sub,
      actorNama: actor.name,
    })),
  );
  await tx.studentSyncOutbox.createMany({ data: rows, skipDuplicates: true });
  return batchId;
}

export async function dispatchOutboxAndAudit(
  actor: SyncActor,
  totalStudents: number,
  batchId?: string,
): Promise<SyncReport> {
  const report = await replayStudentSyncOutbox(actor, { force: true, batchId });
  const finalReport: SyncReport = { ...report, totalStudents };
  try {
    await prisma.auditLog.create({
      data: {
        actorSub: actor.sub,
        actorNama: actor.name,
        actorRole: actor.role,
        action: "STUDENT_SYNC",
        targetType: "SISWA_SYNC",
        targetId: `${totalStudents}-siswa`,
        detail: finalReport as unknown as object,
      },
    });
  } catch {
    // Jangan ganggu respons utama bila audit log sinkronisasi gagal sementara
  }
  return finalReport;
}

/**
 * Sinkronisasi otomatis idempoten data siswa dari E-Point ke PRESTA, RIASEC, SENTRA, dan eRapor
 * melalui outbox berurutan dengan retry dan mekanisme replay.
 */
export async function syncStudentsToPortals(
  students: readonly (SyncStudentPayload & { eventId?: string })[],
  actor: SyncActor,
): Promise<SyncReport> {
  const syncedAt = new Date().toISOString();
  if (students.length === 0) {
    return { syncedAt, totalStudents: 0, pendingCount: 0, failedCount: 0, portals: [] };
  }

  let report: SyncReport;
  try {
    report = await syncWithOutbox(students, actor);
  } catch (err) {
    if (process.env.NODE_ENV === "production") {
      throw err;
    }
    // Fallback langsung hanya di lingkungan uji terisolasi non-produksi
    const portals: PortalSyncResult[] = [];
    for (const portal of PORTALS) {
      try {
        portals.push(await runPortalDispatch(portal, students, actor.sub, defaultDispatcher));
      } catch (dispatchErr) {
        portals.push({
          portal,
          status: "FAILED",
          count: 0,
          error: dispatchErr instanceof Error ? dispatchErr.message.slice(0, 180) : "Kegagalan sinkronisasi tidak diketahui.",
        });
      }
    }
    report = { syncedAt, totalStudents: students.length, portals };
  }

  try {
    await prisma.auditLog.create({
      data: {
        actorSub: actor.sub,
        actorNama: actor.name,
        actorRole: actor.role,
        action: "STUDENT_SYNC",
        targetType: "SISWA_SYNC",
        targetId: `${students.length}-siswa`,
        detail: report as unknown as object,
      },
    });
  } catch {
    // Jangan ganggu respons utama bila audit log sinkronisasi gagal sementara
  }

  return report;
}

let lastAutoRetryAt = 0;

export async function maybeAutoRetryOutbox(): Promise<void> {
  const now = Date.now();
  if (now - lastAutoRetryAt < 30_000) return;
  lastAutoRetryAt = now;
  try {
    const due = await defaultOutboxStore.listActionable(new Date(now), false, 100);
    if (due.length === 0) return;
    await replayStudentSyncOutbox(
      { sub: "system:auto-retry", name: "Auto Retry Outbox", role: "ADMIN_IT" },
      { force: false },
    );
  } catch {
    // Jangan gagalkan pembacaan status bila auto-retry sementara terkendala
  }
}

export async function getLastSyncStatus(): Promise<SyncReport | null> {
  await maybeAutoRetryOutbox();
  const [row, outboxSummary] = await Promise.all([
    prisma.auditLog.findFirst({
      where: { action: "STUDENT_SYNC" },
      orderBy: { createdAt: "desc" },
    }),
    defaultOutboxStore.summaryCounts().catch(() => null),
  ]);
  if (!row || !row.detail || typeof row.detail !== "object") {
    if (!outboxSummary || !outboxSummary.lastSyncedAt) return null;
    return {
      syncedAt: outboxSummary.lastSyncedAt.toISOString(),
      totalStudents: 0,
      pendingCount: outboxSummary.pending,
      failedCount: outboxSummary.failed,
      portals: PORTALS.map((portal) => {
        const pe = outboxSummary.portalErrors[portal];
        if (pe && pe.failed > 0) {
          return { portal, status: "FAILED", count: 0, failedCount: pe.failed, error: pe.lastError ?? undefined };
        }
        return { portal, status: "SYNCED", count: 0 };
      }),
    };
  }
  const base = row.detail as unknown as SyncReport;
  return {
    ...base,
    pendingCount: outboxSummary?.pending ?? base.pendingCount ?? 0,
    failedCount: outboxSummary?.failed ?? base.failedCount ?? 0,
  };
}
