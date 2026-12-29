import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import { isTuHeadRole } from "./workflow";
import { DomainError, type Actor } from "./workflow";

export type StudentJurusan = "TJKT" | "MPLB";
export type StudentStatus = "AKTIF" | "LULUS" | "KELUAR" | "PINDAH";
export type StudentGender = "L" | "P";

export type StudentRecord = {
  id: string;
  nis: string;
  nisn: string | null;
  nama: string;
  jenisKelamin: StudentGender;
  angkatan: number;
  jurusan: StudentJurusan;
  tingkat: 10 | 11 | 12;
  rombel: string;
  status: StudentStatus;
  statusReason: string | null;
  statusDate: Date | null;
  kontakWali: string | null;
  studentRef: string | null;
  deletedAt: Date | null;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
};

export type StudentCreateInput = {
  nis: string;
  nisn?: string | null;
  nama: string;
  jenisKelamin: string;
  angkatan: number;
  jurusan: string;
  tingkat: number;
  rombel: string;
  kontakWali?: string | null;
  studentRef?: string | null;
};

export type StudentUpdateInput = {
  nama?: string;
  nisn?: string | null;
  jenisKelamin?: string;
  angkatan?: number;
  jurusan?: string;
  tingkat?: number;
  rombel?: string;
  status?: StudentStatus;
  statusReason?: string | null;
  kontakWali?: string | null;
  studentRef?: string | null;
};

export type StudentSearchFilter = {
  q?: string;
  angkatan?: number;
  tingkat?: number;
  jurusan?: string;
  status?: string;
};

export type ImportRawRow = {
  rowNumber: number;
  nis: string;
  nisn?: string | null;
  nama: string;
  jenisKelamin: string;
  angkatan: number;
  jurusan: string;
  tingkat: number;
  rombel: string;
  kontakWali?: string | null;
  studentRef?: string | null;
};

export interface StudentStore {
  transaction<T>(fn: (db: StudentStore) => Promise<T>): Promise<T>;
  findById(id: string): Promise<StudentRecord | null>;
  findByNis(nis: string): Promise<StudentRecord | null>;
  listAll(filter?: StudentSearchFilter): Promise<StudentRecord[]>;
  save(student: StudentRecord): Promise<void>;
  hasTransactions(student: StudentRecord): Promise<boolean>;
  audit(entry: { targetId: string; action: string; actorId: string }): Promise<void>;
}

export class StudentMemoryStore implements StudentStore {
  readonly rows = new Map<string, StudentRecord>();
  readonly studentsWithTx = new Set<string>();
  readonly audits: { targetId: string; action: string; actorId: string }[] = [];

  async transaction<T>(fn: (db: StudentStore) => Promise<T>): Promise<T> {
    return fn(this);
  }
  async findById(id: string): Promise<StudentRecord | null> {
    const r = this.rows.get(id);
    return r && !r.deletedAt ? { ...r } : null;
  }
  async findByNis(nis: string): Promise<StudentRecord | null> {
    for (const r of this.rows.values()) {
      if (r.nis === nis && !r.deletedAt) return { ...r };
    }
    return null;
  }
  async listAll(filter: StudentSearchFilter = {}): Promise<StudentRecord[]> {
    const q = filter.q?.trim().toLowerCase() ?? "";
    return [...this.rows.values()]
      .filter(r => !r.deletedAt)
      .filter(r => (!filter.angkatan ? true : r.angkatan === filter.angkatan))
      .filter(r => (!filter.tingkat ? true : r.tingkat === filter.tingkat))
      .filter(r => (!filter.jurusan ? true : r.jurusan === filter.jurusan))
      .filter(r => (!filter.status ? true : r.status === filter.status))
      .filter(r =>
        !q ? true : r.nis.toLowerCase().includes(q) || r.nama.toLowerCase().includes(q),
      )
      .sort((a, b) => a.nis.localeCompare(b.nis, "id-ID"));
  }
  async save(student: StudentRecord): Promise<void> {
    this.rows.set(student.id, { ...student });
  }
  async hasTransactions(student: StudentRecord): Promise<boolean> {
    return this.studentsWithTx.has(student.id);
  }
  async audit(entry: { targetId: string; action: string; actorId: string }): Promise<void> {
    this.audits.push(entry);
  }
}

const VALID_JURUSAN: readonly StudentJurusan[] = ["TJKT", "MPLB"];
const VALID_STATUS: readonly StudentStatus[] = ["AKTIF", "LULUS", "KELUAR", "PINDAH"];
const NIS_RE = /^[0-9A-Za-z-]{4,24}$/;
const REF_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/;

function assertReadable(actor: Actor) {
  if (actor.role !== "tu_staff" && !isTuHeadRole(actor.role) && actor.role !== "principal") {
    throw new DomainError(403, "Akses ditolak");
  }
}

function assertStaffOrHead(actor: Actor) {
  if (actor.role !== "tu_staff" && !isTuHeadRole(actor.role)) {
    throw new DomainError(403, "Akses ditolak");
  }
}

function assertStaffHeadOrPrincipal(actor: Actor) {
  if (actor.role !== "tu_staff" && !isTuHeadRole(actor.role) && actor.role !== "principal") {
    throw new DomainError(403, "Akses ditolak");
  }
}

function normalizeCreateInput(input: StudentCreateInput): {
  nis: string;
  nisn: string | null;
  nama: string;
  jenisKelamin: StudentGender;
  angkatan: number;
  jurusan: StudentJurusan;
  tingkat: 10 | 11 | 12;
  rombel: string;
  kontakWali: string | null;
  studentRef: string | null;
} {
  const nis = String(input.nis ?? "").trim();
  if (!NIS_RE.test(nis)) {
    throw new DomainError(400, "NIS wajib 4 sampai 24 karakter huruf atau angka");
  }
  const nama = String(input.nama ?? "").trim();
  if (nama.length < 2 || nama.length > 120) {
    throw new DomainError(400, "Nama murid wajib diisi");
  }
  const jk = String(input.jenisKelamin ?? "").trim().toUpperCase();
  if (jk !== "L" && jk !== "P") {
    throw new DomainError(400, "Jenis kelamin wajib L atau P");
  }
  const angkatan = Number(input.angkatan);
  if (!Number.isInteger(angkatan) || angkatan < 2015 || angkatan > 2040) {
    throw new DomainError(400, "Angkatan tidak valid");
  }
  const jurusan = String(input.jurusan ?? "").trim().toUpperCase() as StudentJurusan;
  if (!VALID_JURUSAN.includes(jurusan)) {
    throw new DomainError(400, "Jurusan harus TJKT atau MPLB");
  }
  const tingkat = Number(input.tingkat);
  if (tingkat !== 10 && tingkat !== 11 && tingkat !== 12) {
    throw new DomainError(400, "Tingkat kelas harus 10, 11, atau 12");
  }
  const rombel = String(input.rombel ?? "").trim();
  if (!rombel || rombel.length > 40) {
    throw new DomainError(400, "Rombel wajib diisi");
  }
  const nisn = input.nisn?.trim() ? input.nisn.trim().slice(0, 20) : null;
  const kontakWali = input.kontakWali?.trim() ? input.kontakWali.trim().slice(0, 40) : null;
  const studentRef = input.studentRef?.trim() ? input.studentRef.trim() : null;
  if (studentRef && !REF_RE.test(studentRef)) {
    throw new DomainError(400, "Format referensi siswa tidak valid");
  }
  return {
    nis,
    nisn,
    nama,
    jenisKelamin: jk,
    angkatan,
    jurusan,
    tingkat,
    rombel,
    kontakWali,
    studentRef,
  };
}

export async function searchStudents(
  db: StudentStore,
  actor: Actor,
  filter: StudentSearchFilter = {},
): Promise<StudentRecord[]> {
  assertReadable(actor);
  return db.listAll(filter);
}

export async function createStudent(
  db: StudentStore,
  actor: Actor,
  input: StudentCreateInput,
): Promise<StudentRecord> {
  assertStaffOrHead(actor);
  const clean = normalizeCreateInput(input);
  return db.transaction(async tx => {
    if (await tx.findByNis(clean.nis)) {
      throw new DomainError(409, `NIS ${clean.nis} sudah terdaftar`);
    }
    const now = new Date();
    const record: StudentRecord = {
      id: randomUUID(),
      ...clean,
      status: "AKTIF",
      statusReason: null,
      statusDate: null,
      deletedAt: null,
      createdBy: actor.subject,
      updatedBy: actor.subject,
      createdAt: now,
      updatedAt: now,
    };
    await tx.save(record);
    await tx.audit({ targetId: record.id, action: "STUDENT_CREATED", actorId: actor.subject });
    return record;
  });
}

export async function updateStudent(
  db: StudentStore,
  actor: Actor,
  id: string,
  patch: StudentUpdateInput,
): Promise<StudentRecord> {
  assertStaffHeadOrPrincipal(actor);
  return db.transaction(async tx => {
    const existing = await tx.findById(id);
    if (!existing) throw new DomainError(404, "Murid tidak ditemukan");

    const nextStatus = patch.status ?? existing.status;
    if (!VALID_STATUS.includes(nextStatus)) {
      throw new DomainError(400, "Status murid tidak valid");
    }
    if (nextStatus === "KELUAR" || nextStatus === "PINDAH") {
      const reason = patch.statusReason?.trim() ?? existing.statusReason?.trim() ?? "";
      if (!reason) {
        throw new DomainError(400, "Alasan wajib diisi saat status KELUAR atau PINDAH");
      }
    }

    const nextJurusan = patch.jurusan
      ? (patch.jurusan.trim().toUpperCase() as StudentJurusan)
      : existing.jurusan;
    if (!VALID_JURUSAN.includes(nextJurusan)) {
      throw new DomainError(400, "Jurusan harus TJKT atau MPLB");
    }

    const nextTingkat = patch.tingkat !== undefined ? Number(patch.tingkat) : existing.tingkat;
    if (nextTingkat !== 10 && nextTingkat !== 11 && nextTingkat !== 12) {
      throw new DomainError(400, "Tingkat kelas harus 10, 11, atau 12");
    }

    const nextJk = patch.jenisKelamin
      ? (patch.jenisKelamin.trim().toUpperCase() as StudentGender)
      : existing.jenisKelamin;
    if (nextJk !== "L" && nextJk !== "P") {
      throw new DomainError(400, "Jenis kelamin wajib L atau P");
    }

    const nextNama = patch.nama !== undefined ? patch.nama.trim() : existing.nama;
    if (nextNama.length < 2 || nextNama.length > 120) {
      throw new DomainError(400, "Nama murid wajib diisi");
    }

    const nextRombel = patch.rombel !== undefined ? patch.rombel.trim() : existing.rombel;
    if (!nextRombel || nextRombel.length > 40) {
      throw new DomainError(400, "Rombel wajib diisi");
    }

    const updated: StudentRecord = {
      ...existing,
      nama: nextNama,
      nisn: patch.nisn !== undefined ? (patch.nisn?.trim() || null) : existing.nisn,
      jenisKelamin: nextJk,
      angkatan: patch.angkatan !== undefined ? Number(patch.angkatan) : existing.angkatan,
      jurusan: nextJurusan,
      tingkat: nextTingkat as 10 | 11 | 12,
      rombel: nextRombel,
      status: nextStatus,
      statusReason:
        nextStatus === "KELUAR" || nextStatus === "PINDAH"
          ? (patch.statusReason?.trim() || existing.statusReason || null)
          : patch.statusReason?.trim() || null,
      statusDate:
        nextStatus === "KELUAR" || nextStatus === "PINDAH"
          ? existing.statusDate ?? new Date()
          : nextStatus === "AKTIF"
            ? null
            : existing.statusDate,
      kontakWali:
        patch.kontakWali !== undefined ? (patch.kontakWali?.trim() || null) : existing.kontakWali,
      studentRef:
        patch.studentRef !== undefined ? (patch.studentRef?.trim() || null) : existing.studentRef,
      updatedBy: actor.subject,
      updatedAt: new Date(),
    };
    await tx.save(updated);
    await tx.audit({ targetId: updated.id, action: "STUDENT_UPDATED", actorId: actor.subject });
    return updated;
  });
}

export async function deleteStudent(
  db: StudentStore,
  actor: Actor,
  id: string,
): Promise<{ id: string; deleted: true }> {
  assertStaffHeadOrPrincipal(actor);
  return db.transaction(async tx => {
    const existing = await tx.findById(id);
    if (!existing) throw new DomainError(404, "Murid tidak ditemukan");
    if (await tx.hasTransactions(existing)) {
      throw new DomainError(
        409,
        "Murid sudah memiliki tagihan atau pembayaran sehingga tidak dapat dihapus, ubah status menjadi KELUAR atau PINDAH",
      );
    }
    const now = new Date();
    await tx.save({ ...existing, deletedAt: now, updatedBy: actor.subject, updatedAt: now });
    await tx.audit({ targetId: id, action: "STUDENT_DELETED", actorId: actor.subject });
    return { id, deleted: true };
  });
}

export function parseCsvRows(csvText: string): ImportRawRow[] {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const header = lines[0].split(/[,;]/).map(h => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name.toLowerCase());
  return lines.slice(1).map((line, i) => {
    const cols = line.split(/[,;]/).map(c => c.trim());
    const val = (name: string) => {
      const k = idx(name);
      return k >= 0 ? cols[k] ?? "" : "";
    };
    return {
      rowNumber: i + 2,
      nis: val("nis"),
      nisn: val("nisn") || null,
      nama: val("nama"),
      jenisKelamin: val("jeniskelamin") || val("jenis_kelamin") || "L",
      angkatan: Number(val("angkatan")),
      jurusan: val("jurusan"),
      tingkat: Number(val("tingkat")),
      rombel: val("rombel"),
      kontakWali: val("kontakwali") || val("kontak_wali") || null,
      studentRef: val("studentref") || val("student_ref") || null,
    };
  });
}

export async function parseExcelRows(buffer: Uint8Array | ArrayBuffer): Promise<ImportRawRow[]> {
  const wb = new ExcelJS.Workbook();
  // @ts-expect-error ExcelJS accepts Node Buffer / Uint8Array cleanly at runtime
  await wb.xlsx.load(Buffer.from(buffer));
  const ws = wb.worksheets[0];
  if (!ws || ws.rowCount < 2) return [];
  const headers: string[] = [];
  ws.getRow(1).eachCell((cell, colNumber) => {
    headers[colNumber] = String(cell.value ?? "").trim().toLowerCase();
  });
  const colIndex = (name: string) => headers.findIndex(h => h === name.toLowerCase());
  const rows: ImportRawRow[] = [];
  for (let r = 2; r <= ws.rowCount; r += 1) {
    const row = ws.getRow(r);
    const read = (name: string) => {
      const i = colIndex(name);
      return i > 0 ? String(row.getCell(i).value ?? "").trim() : "";
    };
    const nis = read("nis");
    const nama = read("nama");
    if (!nis && !nama) continue;
    rows.push({
      rowNumber: r,
      nis,
      nisn: read("nisn") || null,
      nama,
      jenisKelamin: read("jeniskelamin") || read("jenis_kelamin") || "L",
      angkatan: Number(read("angkatan")),
      jurusan: read("jurusan"),
      tingkat: Number(read("tingkat")),
      rombel: read("rombel"),
      kontakWali: read("kontakwali") || read("kontak_wali") || null,
      studentRef: read("studentref") || read("student_ref") || null,
    });
  }
  return rows;
}

export async function buildStudentTemplateWorkbook(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Template Data Murid");
  ws.addRow([
    "nis",
    "nama",
    "jenisKelamin",
    "angkatan",
    "jurusan",
    "tingkat",
    "rombel",
    "nisn",
    "kontakWali",
  ]);
  ws.addRow([
    "20269001",
    "Contoh Nama Murid",
    "L",
    2026,
    "TJKT",
    10,
    "X TJKT 1",
    "0090000001",
    "081200000000",
  ]);
  ws.getRow(1).font = { bold: true };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function buildStudentTemplateCsv(): string {
  const header = "nis,nama,jenisKelamin,angkatan,jurusan,tingkat,rombel,nisn,kontakWali";
  const sample = "20269001,Contoh Nama Murid,L,2026,TJKT,10,X TJKT 1,0090000001,081200000000";
  return `\uFEFF${header}\r\n${sample}\r\n`;
}

export async function importStudents(
  db: StudentStore,
  actor: Actor,
  rawRows: readonly ImportRawRow[],
  mode: "preview" | "commit",
): Promise<{
  validRows: StudentCreateInput[];
  errors: { rowNumber: number; nis: string; reason: string }[];
  insertedCount: number;
}> {
  assertStaffOrHead(actor);
  const existing = await db.listAll();
  const seenNis = new Set(existing.map(s => s.nis));
  const validRows: StudentCreateInput[] = [];
  const errors: { rowNumber: number; nis: string; reason: string }[] = [];

  for (const raw of rawRows) {
    try {
      const normalized = normalizeCreateInput(raw);
      if (seenNis.has(normalized.nis)) {
        errors.push({
          rowNumber: raw.rowNumber,
          nis: raw.nis,
          reason: `NIS ${normalized.nis} ganda atau sudah terdaftar`,
        });
        continue;
      }
      seenNis.add(normalized.nis);
      validRows.push(normalized);
    } catch (err) {
      errors.push({
        rowNumber: raw.rowNumber,
        nis: raw.nis || "-",
        reason: err instanceof Error ? err.message : "Data baris tidak valid",
      });
    }
  }

  if (mode === "preview" || validRows.length === 0) {
    return { validRows, errors, insertedCount: 0 };
  }

  let insertedCount = 0;
  await db.transaction(async tx => {
    const now = new Date();
    for (const item of validRows) {
      const clean = normalizeCreateInput(item);
      const record: StudentRecord = {
        id: randomUUID(),
        ...clean,
        status: "AKTIF",
        statusReason: null,
        statusDate: null,
        deletedAt: null,
        createdBy: actor.subject,
        updatedBy: actor.subject,
        createdAt: now,
        updatedAt: now,
      };
      await tx.save(record);
      await tx.audit({ targetId: record.id, action: "STUDENT_IMPORTED", actorId: actor.subject });
      insertedCount += 1;
    }
  });

  return { validRows, errors, insertedCount };
}

function nextRombelLabel(rombel: string, nextTingkat: number): string {
  const cleaned = rombel.trim();
  const roman = nextTingkat === 11 ? "XI" : nextTingkat === 12 ? "XII" : "XII";
  if (/^X\s+/i.test(cleaned) && nextTingkat === 11) return cleaned.replace(/^X\s+/i, `${roman} `);
  if (/^XI\s+/i.test(cleaned) && nextTingkat === 12) return cleaned.replace(/^XI\s+/i, `${roman} `);
  return cleaned;
}

export async function promoteCohort(
  db: StudentStore,
  actor: Actor,
  input: { angkatan: number; mode: "preview" | "commit" },
): Promise<{
  angkatan: number;
  affectedCount: number;
  summary: { toTingkat11: number; toTingkat12: number; toLulus: number };
}> {
  if (!isTuHeadRole(actor.role)) {
    throw new DomainError(403, "Kenaikan kelas hanya untuk Kepala TU");
  }
  if (!Number.isInteger(input.angkatan) || input.angkatan < 2015 || input.angkatan > 2040) {
    throw new DomainError(400, "Angkatan tidak valid");
  }

  const active = await db.listAll({ angkatan: input.angkatan, status: "AKTIF" });
  const summary = {
    toTingkat11: active.filter(s => s.tingkat === 10).length,
    toTingkat12: active.filter(s => s.tingkat === 11).length,
    toLulus: active.filter(s => s.tingkat === 12).length,
  };

  if (input.mode === "preview") {
    return { angkatan: input.angkatan, affectedCount: active.length, summary };
  }

  await db.transaction(async tx => {
    const now = new Date();
    for (const s of active) {
      if (s.tingkat === 12) {
        await tx.save({
          ...s,
          status: "LULUS",
          statusReason: `Lulus kenaikan angkatan ${input.angkatan}`,
          statusDate: now,
          updatedBy: actor.subject,
          updatedAt: now,
        });
      } else {
        const nextTingkat = (s.tingkat + 1) as 11 | 12;
        await tx.save({
          ...s,
          tingkat: nextTingkat,
          rombel: nextRombelLabel(s.rombel, nextTingkat),
          updatedBy: actor.subject,
          updatedAt: now,
        });
      }
      await tx.audit({ targetId: s.id, action: "STUDENT_PROMOTED", actorId: actor.subject });
    }
  });

  return { angkatan: input.angkatan, affectedCount: active.length, summary };
}
