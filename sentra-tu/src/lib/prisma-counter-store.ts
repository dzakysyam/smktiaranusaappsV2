import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./prisma";
import {
  formatReceiptNo,
  type AllocationItem,
  type CounterPaymentRecord,
  type CounterPaymentStore,
  type CounterStudentInfo,
  type OpenChargeItem,
  type PaymentMetode,
} from "./counter-payments";
import { legacyKindToJenis, type PembiayaanJenis } from "./tariffs";

function toCounterPayment(row: {
  id: string;
  studentId: string | null;
  chargeId: string;
  amount: number;
  reference: string;
  receiptNo: string | null;
  metode: string;
  tanggalBayar: Date;
  buktiPath: string | null;
  recordedBy: string;
  status: string;
  voidedBy: string | null;
  reason: string | null;
  student?: { nis: string; nama: string; rombel: string } | null;
  allocations?: { chargeId: string; nominal: number }[];
}): CounterPaymentRecord {
  return {
    id: row.id,
    studentId: row.studentId,
    studentNis: row.student?.nis,
    studentNama: row.student?.nama,
    studentRombel: row.student?.rombel,
    chargeId: row.chargeId,
    amount: row.amount,
    reference: row.reference,
    receiptNo: row.receiptNo ?? row.reference,
    metode: (row.metode === "TRANSFER" ? "TRANSFER" : "TUNAI") as PaymentMetode,
    tanggalBayar: row.tanggalBayar,
    buktiPath: row.buktiPath,
    recordedBy: row.recordedBy,
    status: row.status,
    voidedBy: row.voidedBy,
    reason: row.reason,
    allocations:
      row.allocations && row.allocations.length > 0
        ? row.allocations
        : [{ chargeId: row.chargeId, nominal: row.amount }],
  };
}

export class PrismaCounterStore implements CounterPaymentStore {
  constructor(private db: Prisma.TransactionClient | PrismaClient = prisma) {}

  async transaction<T>(fn: (db: CounterPaymentStore) => Promise<T>): Promise<T> {
    if (this.db !== prisma) return fn(this);
    return prisma.$transaction(async tx => fn(new PrismaCounterStore(tx)), {
      isolationLevel: "Serializable",
    });
  }

  async findStudentById(id: string): Promise<CounterStudentInfo | null> {
    const row = await this.db.student.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        nis: true,
        nama: true,
        rombel: true,
        tingkat: true,
        jurusan: true,
        angkatan: true,
        status: true,
        studentRef: true,
      },
    });
    return row ?? null;
  }

  async listStudentOpenCharges(student: CounterStudentInfo): Promise<OpenChargeItem[]> {
    const charges = await this.db.studentCharge.findMany({
      where: {
        OR: [
          { studentId: student.id },
          ...(student.studentRef ? [{ studentRef: student.studentRef }] : []),
        ],
      },
      include: {
        allocations: {
          include: { payment: { select: { status: true } } },
        },
        payments: { select: { id: true, amount: true, status: true } },
      },
      orderBy: [{ period: "asc" }, { createdAt: "asc" }],
    });

    return charges.map(c => {
      const acceptedAlloc = c.allocations
        .filter(a => a.payment.status === "DITERIMA" || a.payment.status === "VERIFIED")
        .reduce((s, a) => s + a.nominal, 0);
      const paid =
        c.allocations.length > 0
          ? acceptedAlloc
          : c.payments
              .filter(p => p.status === "DITERIMA" || p.status === "VERIFIED")
              .reduce((s, p) => s + p.amount, 0);
      return {
        id: c.id,
        studentId: c.studentId,
        studentRef: c.studentRef,
        jenis: (c.jenis as PembiayaanJenis | null) ?? legacyKindToJenis(c.kind),
        period: c.period,
        amount: c.amount,
        paid,
        remaining: Math.max(0, c.amount - paid),
        createdAt: c.createdAt,
      };
    });
  }

  async nextReceiptNo(tahun: number): Promise<string> {
    const seq = await this.db.receiptSequence.upsert({
      where: { tahun },
      create: { tahun, urutTerakhir: 1 },
      update: { urutTerakhir: { increment: 1 } },
    });
    return formatReceiptNo(tahun, seq.urutTerakhir);
  }

  async createPayment(payment: CounterPaymentRecord): Promise<CounterPaymentRecord> {
    const created = await this.db.studentPayment.create({
      data: {
        id: payment.id,
        chargeId: payment.chargeId,
        studentId: payment.studentId,
        amount: payment.amount,
        reference: payment.reference,
        receiptNo: payment.receiptNo,
        metode: payment.metode,
        tanggalBayar: payment.tanggalBayar,
        buktiPath: payment.buktiPath,
        recordedBy: payment.recordedBy,
        status: payment.status,
        allocations: {
          create: payment.allocations.map((a: AllocationItem) => ({
            chargeId: a.chargeId,
            nominal: a.nominal,
          })),
        },
      },
      include: {
        student: { select: { nis: true, nama: true, rombel: true } },
        allocations: { select: { chargeId: true, nominal: true } },
      },
    });
    return toCounterPayment(created);
  }

  async findPaymentById(id: string): Promise<CounterPaymentRecord | null> {
    const row = await this.db.studentPayment.findUnique({
      where: { id },
      include: {
        student: { select: { nis: true, nama: true, rombel: true } },
        allocations: { select: { chargeId: true, nominal: true } },
      },
    });
    return row ? toCounterPayment(row) : null;
  }

  async updatePaymentVoided(
    id: string,
    input: { voidedBy: string; reason: string },
  ): Promise<CounterPaymentRecord> {
    const updated = await this.db.studentPayment.update({
      where: { id },
      data: {
        status: "DIBATALKAN",
        voidedBy: input.voidedBy,
        reason: input.reason,
      },
      include: {
        student: { select: { nis: true, nama: true, rombel: true } },
        allocations: { select: { chargeId: true, nominal: true } },
      },
    });
    return toCounterPayment(updated);
  }

  async listTodayPayments(wibDatePrefix: string): Promise<CounterPaymentRecord[]> {
    const start = new Date(`${wibDatePrefix}T00:00:00+07:00`);
    const end = new Date(`${wibDatePrefix}T23:59:59.999+07:00`);
    const rows = await this.db.studentPayment.findMany({
      where: {
        tanggalBayar: { gte: start, lte: end },
      },
      include: {
        student: { select: { nis: true, nama: true, rombel: true } },
        allocations: { select: { chargeId: true, nominal: true } },
      },
      orderBy: { tanggalBayar: "desc" },
      take: 200,
    });
    return rows.map(toCounterPayment);
  }

  async listStudentPayments(student: CounterStudentInfo): Promise<CounterPaymentRecord[]> {
    const rows = await this.db.studentPayment.findMany({
      where: {
        OR: [
          { studentId: student.id },
          ...(student.studentRef ? [{ charge: { studentRef: student.studentRef } }] : []),
        ],
      },
      include: {
        student: { select: { nis: true, nama: true, rombel: true } },
        allocations: { select: { chargeId: true, nominal: true } },
      },
      orderBy: { tanggalBayar: "desc" },
    });
    return rows.map(toCounterPayment);
  }

  async audit(entry: { targetId: string; action: string; actorId: string }) {
    await this.db.financeAudit.create({ data: entry });
  }
}

export const counterStore = new PrismaCounterStore();
