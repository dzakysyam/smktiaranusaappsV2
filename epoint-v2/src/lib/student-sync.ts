import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";

export type SyncStudentPayload = {
  readonly nis: string;
  readonly nisn: string | null;
  readonly nama: string;
  readonly namaKelas: string;
  readonly jurusan: "MPLB" | "TJKT";
  readonly jenisKelamin: "L" | "P";
  readonly status: "AKTIF" | "NONAKTIF" | "LULUS" | "PINDAH" | "KELUAR";
  readonly tahunLulus: string | null;
};

export type PortalSyncResult = {
  readonly portal: "presta" | "riasec" | "sentra" | "eraport";
  readonly status: "SYNCED" | "SKIPPED" | "FAILED";
  readonly count: number;
  readonly error?: string;
};

export type SyncReport = {
  readonly syncedAt: string;
  readonly totalStudents: number;
  readonly portals: readonly PortalSyncResult[];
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
    count = 0;
    for (const s of students) {
      const id = `master-${s.nis}`;
      await prisma.$executeRaw`
        INSERT INTO riasec.master_students (id, nis, nama, kelas, jenis_kelamin, periode, created_at)
        VALUES (${id}, ${s.nis}, ${s.nama}, ${s.namaKelas}, ${s.jenisKelamin}, ${periode}, NOW())
        ON CONFLICT (id) DO UPDATE SET
          nama = EXCLUDED.nama,
          kelas = EXCLUDED.kelas,
          jenis_kelamin = EXCLUDED.jenis_kelamin
      `;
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

async function syncToEraport(students: readonly SyncStudentPayload[]): Promise<PortalSyncResult> {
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
      const data = (await res.json().catch(() => null)) as { dipetakan?: number } | null;
      count = typeof data?.dipetakan === "number" ? data.dipetakan : students.length;
    } finally {
      clearTimeout(timer);
    }
  });
  return { portal: "eraport", status: "SYNCED", count };
}

/**
 * Sinkronisasi otomatis idempoten data siswa dari E-Point ke PRESTA, RIASEC, SENTRA, dan eRapor.
 * Kegagalan satu portal tidak membatalkan penyimpanan di E-Point maupun portal lain.
 */
export async function syncStudentsToPortals(
  students: readonly SyncStudentPayload[],
  actor: SyncActor,
): Promise<SyncReport> {
  const syncedAt = new Date().toISOString();
  if (students.length === 0) {
    return { syncedAt, totalStudents: 0, portals: [] };
  }

  const portals: PortalSyncResult[] = [];
  const tasks: ReadonlyArray<{ portal: PortalSyncResult["portal"]; run: () => Promise<PortalSyncResult> }> = [
    { portal: "presta", run: () => syncToPresta(students) },
    { portal: "riasec", run: () => syncToRiasec(students) },
    { portal: "sentra", run: () => syncToSentra(students, actor.sub) },
    { portal: "eraport", run: () => syncToEraport(students) },
  ];
  for (const task of tasks) {
    try {
      portals.push(await task.run());
    } catch (err) {
      portals.push({
        portal: task.portal,
        status: "FAILED",
        count: 0,
        error: err instanceof Error ? err.message.slice(0, 180) : "Kegagalan sinkronisasi tidak diketahui.",
      });
    }
  }

  const report: SyncReport = { syncedAt, totalStudents: students.length, portals };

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

export async function getLastSyncStatus(): Promise<SyncReport | null> {
  const row = await prisma.auditLog.findFirst({
    where: { action: "STUDENT_SYNC" },
    orderBy: { createdAt: "desc" },
  });
  if (!row || !row.detail || typeof row.detail !== "object") return null;
  return row.detail as unknown as SyncReport;
}
