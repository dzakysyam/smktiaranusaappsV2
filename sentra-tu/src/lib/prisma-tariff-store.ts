import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./prisma";
import type { StudentGender, StudentJurusan, StudentRecord, StudentStatus } from "./students";
import {
  legacyKindToJenis,
  type ExtendedChargeRecord,
  type PembiayaanJenis,
  type TariffRuleRecord,
  type TariffStore,
} from "./tariffs";

export class PrismaTariffStore implements TariffStore {
  constructor(private db: Prisma.TransactionClient | PrismaClient = prisma) {}

  async transaction<T>(fn: (db: TariffStore) => Promise<T>): Promise<T> {
    if (this.db !== prisma) return fn(this);
    return prisma.$transaction(async tx => fn(new PrismaTariffStore(tx)), {
      isolationLevel: "Serializable",
    });
  }

  async listTariffs(filter: { tahunAjaran?: string; jenis?: string; angkatan?: number; tingkat?: number } = {}) {
    const rows = await this.db.tariffRule.findMany({
      where: {
        ...(filter.tahunAjaran ? { tahunAjaran: filter.tahunAjaran } : {}),
        ...(filter.jenis ? { jenis: filter.jenis } : {}),
        ...(filter.angkatan ? { angkatan: filter.angkatan } : {}),
        ...(filter.tingkat ? { tingkat: filter.tingkat } : {}),
      },
      orderBy: [{ tahunAjaran: "desc" }, { angkatan: "desc" }, { tingkat: "asc" }, { jenis: "asc" }],
    });
    return rows.map(r => ({
      ...r,
      jenis: r.jenis as PembiayaanJenis,
      tingkat: r.tingkat as 10 | 11 | 12,
      jurusan: (r.jurusan as StudentJurusan | null) ?? null,
    }));
  }

  async upsertTariff(
    rule: Omit<TariffRuleRecord, "id" | "createdAt" | "berlakuMulai">,
  ): Promise<TariffRuleRecord> {
    const row = await this.db.tariffRule.upsert({
      where: {
        jenis_angkatan_tingkat_tahunAjaran_jurusanKey: {
          jenis: rule.jenis,
          angkatan: rule.angkatan,
          tingkat: rule.tingkat,
          tahunAjaran: rule.tahunAjaran,
          jurusanKey: rule.jurusanKey,
        },
      },
      create: rule,
      update: {
        nominal: rule.nominal,
        dibuatOleh: rule.dibuatOleh,
        catatan: rule.catatan,
        berlakuMulai: new Date(),
      },
    });
    return {
      ...row,
      jenis: row.jenis as PembiayaanJenis,
      tingkat: row.tingkat as 10 | 11 | 12,
      jurusan: (row.jurusan as StudentJurusan | null) ?? null,
    };
  }

  async listActiveStudents(filter: { angkatan: number; tingkat?: number; jurusan?: StudentJurusan | null }): Promise<StudentRecord[]> {
    const rows = await this.db.student.findMany({
      where: {
        deletedAt: null,
        status: "AKTIF",
        angkatan: filter.angkatan,
        ...(filter.tingkat !== undefined ? { tingkat: filter.tingkat } : {}),
        ...(filter.jurusan ? { jurusan: filter.jurusan } : {}),
      },
      orderBy: { nis: "asc" },
    });
    return rows.map(r => ({
      ...r,
      jenisKelamin: r.jenisKelamin as StudentGender,
      jurusan: r.jurusan as StudentJurusan,
      tingkat: r.tingkat as 10 | 11 | 12,
      status: r.status as StudentStatus,
    }));
  }

  async findTariffForStudent(input: {
    jenis: PembiayaanJenis;
    angkatan: number;
    tingkat: number;
    tahunAjaran: string;
    jurusan: StudentJurusan;
  }): Promise<TariffRuleRecord | null> {
    const exact = await this.db.tariffRule.findUnique({
      where: {
        jenis_angkatan_tingkat_tahunAjaran_jurusanKey: {
          jenis: input.jenis,
          angkatan: input.angkatan,
          tingkat: input.tingkat,
          tahunAjaran: input.tahunAjaran,
          jurusanKey: input.jurusan,
        },
      },
    });
    const row =
      exact ??
      (await this.db.tariffRule.findUnique({
        where: {
          jenis_angkatan_tingkat_tahunAjaran_jurusanKey: {
            jenis: input.jenis,
            angkatan: input.angkatan,
            tingkat: input.tingkat,
            tahunAjaran: input.tahunAjaran,
            jurusanKey: "ALL",
          },
        },
      }));
    if (!row) return null;
    return {
      ...row,
      jenis: row.jenis as PembiayaanJenis,
      tingkat: row.tingkat as 10 | 11 | 12,
      jurusan: (row.jurusan as StudentJurusan | null) ?? null,
    };
  }

  async listExistingChargeKeys(keys: { studentRef: string; kind: string; period: string }[]): Promise<Set<string>> {
    if (keys.length === 0) return new Set();
    const refs = [...new Set(keys.map(k => k.studentRef))];
    const existing = await this.db.studentCharge.findMany({
      where: { studentRef: { in: refs } },
      select: { studentRef: true, kind: true, period: true },
    });
    return new Set(existing.map(c => `${c.studentRef}::${c.kind}::${c.period}`));
  }

  async createCharge(charge: Omit<ExtendedChargeRecord, "createdAt">): Promise<ExtendedChargeRecord> {
    const created = await this.db.studentCharge.create({
      data: {
        id: charge.id,
        studentRef: charge.studentRef,
        studentId: charge.studentId,
        kind: charge.kind,
        jenis: charge.jenis,
        period: charge.period,
        tahunAjaran: charge.tahunAjaran,
        tingkatSaatTerbit: charge.tingkatSaatTerbit,
        amount: charge.amount,
        nominalTerbit: charge.nominalTerbit,
        dikoreksiOleh: charge.dikoreksiOleh,
        alasanKoreksi: charge.alasanKoreksi,
        createdBy: charge.createdBy,
      },
    });
    return {
      ...created,
      jenis: (created.jenis as PembiayaanJenis | null) ?? legacyKindToJenis(created.kind),
    };
  }

  async findChargeById(id: string): Promise<ExtendedChargeRecord | null> {
    const row = await this.db.studentCharge.findUnique({ where: { id } });
    if (!row) return null;
    return {
      ...row,
      jenis: (row.jenis as PembiayaanJenis | null) ?? legacyKindToJenis(row.kind),
    };
  }

  async updateChargeNominal(
    id: string,
    input: { amount: number; dikoreksiOleh: string; alasanKoreksi: string },
  ): Promise<ExtendedChargeRecord> {
    const updated = await this.db.studentCharge.update({
      where: { id },
      data: input,
    });
    return {
      ...updated,
      jenis: (updated.jenis as PembiayaanJenis | null) ?? legacyKindToJenis(updated.kind),
    };
  }

  async audit(entry: { targetId: string; action: string; actorId: string }): Promise<void> {
    await this.db.financeAudit.create({ data: entry });
  }
}

export const tariffStore = new PrismaTariffStore();
