import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./prisma";
import type {
  StudentGender,
  StudentJurusan,
  StudentRecord,
  StudentSearchFilter,
  StudentStatus,
  StudentStore,
} from "./students";

function toRecord(row: {
  id: string;
  nis: string;
  nisn: string | null;
  nama: string;
  jenisKelamin: string;
  angkatan: number;
  jurusan: string;
  tingkat: number;
  rombel: string;
  status: string;
  statusReason: string | null;
  statusDate: Date | null;
  kontakWali: string | null;
  studentRef: string | null;
  deletedAt: Date | null;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}): StudentRecord {
  return {
    ...row,
    jenisKelamin: row.jenisKelamin as StudentGender,
    jurusan: row.jurusan as StudentJurusan,
    tingkat: row.tingkat as 10 | 11 | 12,
    status: row.status as StudentStatus,
  };
}

export class PrismaStudentStore implements StudentStore {
  constructor(private db: Prisma.TransactionClient | PrismaClient = prisma) {}

  async transaction<T>(fn: (db: StudentStore) => Promise<T>): Promise<T> {
    if (this.db !== prisma) return fn(this);
    return prisma.$transaction(async tx => fn(new PrismaStudentStore(tx)), {
      isolationLevel: "Serializable",
    });
  }

  async findById(id: string): Promise<StudentRecord | null> {
    const row = await this.db.student.findFirst({ where: { id, deletedAt: null } });
    return row ? toRecord(row) : null;
  }

  async findByNis(nis: string): Promise<StudentRecord | null> {
    const row = await this.db.student.findFirst({ where: { nis, deletedAt: null } });
    return row ? toRecord(row) : null;
  }

  async listAll(filter: StudentSearchFilter = {}): Promise<StudentRecord[]> {
    const q = filter.q?.trim();
    const rows = await this.db.student.findMany({
      where: {
        deletedAt: null,
        ...(filter.angkatan ? { angkatan: filter.angkatan } : {}),
        ...(filter.tingkat ? { tingkat: filter.tingkat } : {}),
        ...(filter.jurusan ? { jurusan: filter.jurusan } : {}),
        ...(filter.status ? { status: filter.status } : {}),
        ...(q
          ? {
              OR: [
                { nis: { contains: q, mode: "insensitive" } },
                { nama: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ tingkat: "asc" }, { rombel: "asc" }, { nama: "asc" }],
      take: 500,
    });
    return rows.map(toRecord);
  }

  async save(student: StudentRecord): Promise<void> {
    await this.db.student.upsert({
      where: { id: student.id },
      create: student,
      update: {
        nisn: student.nisn,
        nama: student.nama,
        jenisKelamin: student.jenisKelamin,
        angkatan: student.angkatan,
        jurusan: student.jurusan,
        tingkat: student.tingkat,
        rombel: student.rombel,
        status: student.status,
        statusReason: student.statusReason,
        statusDate: student.statusDate,
        kontakWali: student.kontakWali,
        studentRef: student.studentRef,
        deletedAt: student.deletedAt,
        updatedBy: student.updatedBy,
        updatedAt: student.updatedAt,
      },
    });
  }

  async hasTransactions(student: StudentRecord): Promise<boolean> {
    const [chargeCount, paymentCount] = await Promise.all([
      this.db.studentCharge.count({
        where: {
          OR: [
            { studentId: student.id },
            ...(student.studentRef ? [{ studentRef: student.studentRef }] : []),
          ],
        },
      }),
      this.db.studentPayment.count({
        where: { studentId: student.id },
      }),
    ]);
    return chargeCount > 0 || paymentCount > 0;
  }

  async audit(entry: { targetId: string; action: string; actorId: string }): Promise<void> {
    await this.db.financeAudit.create({
      data: {
        targetId: entry.targetId,
        action: entry.action,
        actorId: entry.actorId,
      },
    });
  }
}

export const studentStore = new PrismaStudentStore();
