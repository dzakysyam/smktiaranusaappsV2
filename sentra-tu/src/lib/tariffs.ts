import { randomUUID } from "node:crypto";
import { DomainError, isTuHeadRole, type Actor } from "./workflow";
import type { StudentJurusan, StudentRecord } from "./students";

export type PembiayaanJenis = "PANGKAL" | "SPP" | "KEGIATAN";

export type TariffRuleRecord = {
  id: string;
  jenis: PembiayaanJenis;
  angkatan: number;
  tingkat: 10 | 11 | 12;
  tahunAjaran: string;
  jurusan: StudentJurusan | null;
  jurusanKey: string;
  nominal: number;
  berlakuMulai: Date;
  dibuatOleh: string;
  catatan: string | null;
  createdAt: Date;
};

export type ExtendedChargeRecord = {
  id: string;
  studentRef: string;
  studentId: string | null;
  kind: string;
  jenis: PembiayaanJenis;
  period: string;
  tahunAjaran: string | null;
  tingkatSaatTerbit: number | null;
  amount: number;
  nominalTerbit: number | null;
  dikoreksiOleh: string | null;
  alasanKoreksi: string | null;
  createdBy: string;
  createdAt: Date;
};

export interface TariffStore {
  transaction<T>(fn: (db: TariffStore) => Promise<T>): Promise<T>;
  listTariffs(filter?: { tahunAjaran?: string; jenis?: string; angkatan?: number; tingkat?: number }): Promise<TariffRuleRecord[]>;
  upsertTariff(rule: Omit<TariffRuleRecord, "id" | "createdAt" | "berlakuMulai">): Promise<TariffRuleRecord>;
  listActiveStudents(filter: { angkatan: number; tingkat?: number; jurusan?: StudentJurusan | null }): Promise<StudentRecord[]>;
  findTariffForStudent(input: {
    jenis: PembiayaanJenis;
    angkatan: number;
    tingkat: number;
    tahunAjaran: string;
    jurusan: StudentJurusan;
  }): Promise<TariffRuleRecord | null>;
  listExistingChargeKeys(keys: { studentRef: string; kind: string; period: string }[]): Promise<Set<string>>;
  createCharge(charge: Omit<ExtendedChargeRecord, "createdAt">): Promise<ExtendedChargeRecord>;
  findChargeById(id: string): Promise<ExtendedChargeRecord | null>;
  updateChargeNominal(id: string, input: { amount: number; dikoreksiOleh: string; alasanKoreksi: string }): Promise<ExtendedChargeRecord>;
  audit(entry: { targetId: string; action: string; actorId: string }): Promise<void>;
}

export class TariffMemoryStore implements TariffStore {
  readonly tariffs: TariffRuleRecord[] = [];
  readonly students: StudentRecord[] = [];
  readonly charges: ExtendedChargeRecord[] = [];
  readonly audits: { targetId: string; action: string; actorId: string }[] = [];

  async transaction<T>(fn: (db: TariffStore) => Promise<T>): Promise<T> {
    return fn(this);
  }
  async listTariffs(filter: { tahunAjaran?: string; jenis?: string; angkatan?: number; tingkat?: number } = {}) {
    return this.tariffs
      .filter(t => (!filter.tahunAjaran ? true : t.tahunAjaran === filter.tahunAjaran))
      .filter(t => (!filter.jenis ? true : t.jenis === filter.jenis))
      .filter(t => (!filter.angkatan ? true : t.angkatan === filter.angkatan))
      .filter(t => (!filter.tingkat ? true : t.tingkat === filter.tingkat))
      .map(t => ({ ...t }));
  }
  async upsertTariff(rule: Omit<TariffRuleRecord, "id" | "createdAt" | "berlakuMulai">): Promise<TariffRuleRecord> {
    const idx = this.tariffs.findIndex(
      t =>
        t.jenis === rule.jenis &&
        t.angkatan === rule.angkatan &&
        t.tingkat === rule.tingkat &&
        t.tahunAjaran === rule.tahunAjaran &&
        t.jurusanKey === rule.jurusanKey,
    );
    const now = new Date();
    if (idx >= 0) {
      const updated = { ...this.tariffs[idx], ...rule, berlakuMulai: now };
      this.tariffs[idx] = updated;
      return { ...updated };
    }
    const created: TariffRuleRecord = {
      ...rule,
      id: randomUUID(),
      berlakuMulai: now,
      createdAt: now,
    };
    this.tariffs.push(created);
    return { ...created };
  }
  async listActiveStudents(filter: { angkatan: number; tingkat?: number; jurusan?: StudentJurusan | null }) {
    return this.students.filter(
      s =>
        !s.deletedAt &&
        s.status === "AKTIF" &&
        s.angkatan === filter.angkatan &&
        (filter.tingkat === undefined ? true : s.tingkat === filter.tingkat) &&
        (!filter.jurusan ? true : s.jurusan === filter.jurusan),
    );
  }
  async findTariffForStudent(input: {
    jenis: PembiayaanJenis;
    angkatan: number;
    tingkat: number;
    tahunAjaran: string;
    jurusan: StudentJurusan;
  }) {
    const exact = this.tariffs.find(
      t =>
        t.jenis === input.jenis &&
        t.angkatan === input.angkatan &&
        t.tingkat === input.tingkat &&
        t.tahunAjaran === input.tahunAjaran &&
        t.jurusanKey === input.jurusan,
    );
    if (exact) return { ...exact };
    const general = this.tariffs.find(
      t =>
        t.jenis === input.jenis &&
        t.angkatan === input.angkatan &&
        t.tingkat === input.tingkat &&
        t.tahunAjaran === input.tahunAjaran &&
        t.jurusanKey === "ALL",
    );
    return general ? { ...general } : null;
  }
  async listExistingChargeKeys(keys: { studentRef: string; kind: string; period: string }[]) {
    const set = new Set<string>();
    for (const k of keys) {
      if (this.charges.some(c => c.studentRef === k.studentRef && c.kind === k.kind && c.period === k.period)) {
        set.add(`${k.studentRef}::${k.kind}::${k.period}`);
      }
    }
    return set;
  }
  async createCharge(charge: Omit<ExtendedChargeRecord, "createdAt">): Promise<ExtendedChargeRecord> {
    const created: ExtendedChargeRecord = { ...charge, createdAt: new Date() };
    this.charges.push(created);
    return { ...created };
  }
  async findChargeById(id: string): Promise<ExtendedChargeRecord | null> {
    const c = this.charges.find(x => x.id === id);
    return c ? { ...c } : null;
  }
  async updateChargeNominal(id: string, input: { amount: number; dikoreksiOleh: string; alasanKoreksi: string }) {
    const idx = this.charges.findIndex(x => x.id === id);
    if (idx < 0) throw new DomainError(404, "Tagihan tidak ditemukan");
    const updated = { ...this.charges[idx], amount: input.amount, dikoreksiOleh: input.dikoreksiOleh, alasanKoreksi: input.alasanKoreksi };
    this.charges[idx] = updated;
    return { ...updated };
  }
  async audit(entry: { targetId: string; action: string; actorId: string }) {
    this.audits.push(entry);
  }
}

const TAHUN_AJARAN_RE = /^(\d{4})\/(\d{4})$/;
const VALID_JENIS: readonly PembiayaanJenis[] = ["PANGKAL", "SPP", "KEGIATAN"];

export function legacyKindToJenis(kind: string): PembiayaanJenis {
  const upper = kind.trim().toUpperCase();
  if (upper === "SPMB" || upper === "PANGKAL") return "PANGKAL";
  if (upper === "TAHUNAN" || upper === "KEGIATAN") return "KEGIATAN";
  return "SPP";
}

export function jenisToLegacyKind(jenis: PembiayaanJenis): "SPP" | "SPMB" | "TAHUNAN" {
  if (jenis === "PANGKAL") return "SPMB";
  if (jenis === "KEGIATAN") return "TAHUNAN";
  return "SPP";
}

export function academicYearMonths(tahunAjaran: string): string[] {
  const m = TAHUN_AJARAN_RE.exec(tahunAjaran.trim());
  if (!m) throw new DomainError(400, "Format tahun ajaran harus YYYY/YYYY, contoh 2026/2027");
  const start = Number(m[1]);
  const end = Number(m[2]);
  if (end !== start + 1) {
    throw new DomainError(400, "Tahun ajaran harus berurutan satu tahun, contoh 2026/2027");
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return [
    ...[7, 8, 9, 10, 11, 12].map(mo => `${start}-${pad(mo)}`),
    ...[1, 2, 3, 4, 5, 6].map(mo => `${end}-${pad(mo)}`),
  ];
}

function assertReadable(actor: Actor) {
  if (actor.role !== "tu_staff" && !isTuHeadRole(actor.role) && actor.role !== "principal") {
    throw new DomainError(403, "Akses ditolak");
  }
}

function assertTuHead(actor: Actor) {
  if (!isTuHeadRole(actor.role) && actor.role !== "principal") {
    throw new DomainError(403, "Pengaturan tarif dan penerbitan tagihan khusus Kepala TU atau Kepala Sekolah");
  }
}

export async function listTariffRules(
  db: TariffStore,
  actor: Actor,
  filter?: { tahunAjaran?: string; jenis?: string; angkatan?: number; tingkat?: number },
): Promise<TariffRuleRecord[]> {
  assertReadable(actor);
  return db.listTariffs(filter);
}

export async function saveTariffRule(
  db: TariffStore,
  actor: Actor,
  input: {
    jenis: PembiayaanJenis;
    angkatan: number;
    tingkat: number;
    tahunAjaran: string;
    jurusan?: StudentJurusan | null;
    nominal: number;
    catatan?: string | null;
  },
): Promise<{ rule: TariffRuleRecord; applicableStudentCount: number }> {
  assertTuHead(actor);
  if (!VALID_JENIS.includes(input.jenis)) {
    throw new DomainError(400, "Jenis pembiayaan harus PANGKAL, SPP, atau KEGIATAN");
  }
  academicYearMonths(input.tahunAjaran);
  if (!Number.isInteger(input.angkatan) || input.angkatan < 2015 || input.angkatan > 2040) {
    throw new DomainError(400, "Angkatan tidak valid");
  }
  if (input.jenis === "PANGKAL" && input.tingkat !== 10) {
    throw new DomainError(400, "Tarif uang Pangkal hanya berlaku untuk tingkat 10");
  }
  if (input.tingkat !== 10 && input.tingkat !== 11 && input.tingkat !== 12) {
    throw new DomainError(400, "Tingkat kelas harus 10, 11, atau 12");
  }
  if (!Number.isSafeInteger(input.nominal) || input.nominal <= 0 || input.nominal > 2_000_000_000) {
    throw new DomainError(400, "Nominal tarif harus bilangan bulat lebih dari nol");
  }
  const jurusan = input.jurusan ?? null;
  const jurusanKey = jurusan ?? "ALL";

  const rule = await db.transaction(async tx => {
    const saved = await tx.upsertTariff({
      jenis: input.jenis,
      angkatan: input.angkatan,
      tingkat: input.tingkat as 10 | 11 | 12,
      tahunAjaran: input.tahunAjaran.trim(),
      jurusan,
      jurusanKey,
      nominal: input.nominal,
      dibuatOleh: actor.subject,
      catatan: input.catatan?.trim() || null,
    });
    await tx.audit({ targetId: saved.id, action: "TARIFF_SAVED", actorId: actor.subject });
    return saved;
  });

  const matchingStudents = await db.listActiveStudents({
    angkatan: input.angkatan,
    tingkat: input.tingkat,
    jurusan,
  });
  return { rule, applicableStudentCount: matchingStudents.length };
}

export async function generateChargesFromTariffs(
  db: TariffStore,
  actor: Actor,
  input: {
    jenis: PembiayaanJenis;
    angkatan: number;
    tingkat: number;
    tahunAjaran: string;
    startMonth?: string;
    mode: "preview" | "commit";
  },
): Promise<{
  targetStudentCount: number;
  newChargeCount: number;
  skippedExistingCount: number;
  missingTariffCount: number;
  totalNominal: number;
  createdCount: number;
}> {
  assertTuHead(actor);
  if (!VALID_JENIS.includes(input.jenis)) {
    throw new DomainError(400, "Jenis pembiayaan tidak valid");
  }
  const months = academicYearMonths(input.tahunAjaran);
  const periods =
    input.jenis === "SPP"
      ? input.startMonth
        ? months.filter(m => m >= input.startMonth!)
        : months
      : input.jenis === "PANGKAL"
        ? [`PANGKAL-${input.angkatan}`]
        : [input.tahunAjaran.trim()];

  const students = await db.listActiveStudents({ angkatan: input.angkatan, tingkat: input.tingkat });
  const planned: {
    student: StudentRecord;
    period: string;
    nominal: number;
    studentRef: string;
    kind: string;
  }[] = [];
  let missingTariffCount = 0;

  for (const s of students) {
    const tariff = await db.findTariffForStudent({
      jenis: input.jenis,
      angkatan: s.angkatan,
      tingkat: s.tingkat,
      tahunAjaran: input.tahunAjaran.trim(),
      jurusan: s.jurusan,
    });
    if (!tariff) {
      missingTariffCount += 1;
      continue;
    }
    const ref = s.studentRef || `NIS-${s.nis}`;
    const kind = jenisToLegacyKind(input.jenis);
    for (const period of periods) {
      planned.push({ student: s, period, nominal: tariff.nominal, studentRef: ref, kind });
    }
  }

  const existingKeys = await db.listExistingChargeKeys(
    planned.map(p => ({ studentRef: p.studentRef, kind: p.kind, period: p.period })),
  );

  const toCreate = planned.filter(
    p => !existingKeys.has(`${p.studentRef}::${p.kind}::${p.period}`),
  );
  const skippedExistingCount = planned.length - toCreate.length;
  const totalNominal = toCreate.reduce((s, p) => s + p.nominal, 0);

  if (input.mode === "preview" || toCreate.length === 0) {
    return {
      targetStudentCount: students.length,
      newChargeCount: toCreate.length,
      skippedExistingCount,
      missingTariffCount,
      totalNominal,
      createdCount: 0,
    };
  }

  let createdCount = 0;
  await db.transaction(async tx => {
    for (const item of toCreate) {
      const created = await tx.createCharge({
        id: randomUUID(),
        studentRef: item.studentRef,
        studentId: item.student.id,
        kind: item.kind,
        jenis: input.jenis,
        period: item.period,
        tahunAjaran: input.tahunAjaran.trim(),
        tingkatSaatTerbit: item.student.tingkat,
        amount: item.nominal,
        nominalTerbit: item.nominal,
        dikoreksiOleh: null,
        alasanKoreksi: null,
        createdBy: actor.subject,
      });
      await tx.audit({ targetId: created.id, action: "CHARGE_GENERATED", actorId: actor.subject });
      createdCount += 1;
    }
  });

  return {
    targetStudentCount: students.length,
    newChargeCount: toCreate.length,
    skippedExistingCount,
    missingTariffCount,
    totalNominal,
    createdCount,
  };
}

export async function correctPublishedCharge(
  db: TariffStore,
  actor: Actor,
  chargeId: string,
  input: { nominal: number; reason: string },
): Promise<ExtendedChargeRecord> {
  assertTuHead(actor);
  if (!Number.isSafeInteger(input.nominal) || input.nominal <= 0 || input.nominal > 2_000_000_000) {
    throw new DomainError(400, "Nominal koreksi tidak valid");
  }
  const cleanReason = input.reason.trim();
  if (!cleanReason || cleanReason.length > 200) {
    throw new DomainError(400, "Alasan koreksi wajib diisi");
  }
  return db.transaction(async tx => {
    const existing = await tx.findChargeById(chargeId);
    if (!existing) throw new DomainError(404, "Tagihan tidak ditemukan");
    const updated = await tx.updateChargeNominal(chargeId, {
      amount: input.nominal,
      dikoreksiOleh: actor.subject,
      alasanKoreksi: cleanReason,
    });
    await tx.audit({ targetId: updated.id, action: "CHARGE_CORRECTED", actorId: actor.subject });
    return updated;
  });
}
