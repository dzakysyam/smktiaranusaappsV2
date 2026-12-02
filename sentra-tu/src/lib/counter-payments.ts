import { randomUUID } from "node:crypto";
import { DomainError, isTuHeadRole, type Actor } from "./workflow";
import type { PembiayaanJenis } from "./tariffs";

export type PaymentMetode = "TUNAI" | "TRANSFER";

export type CounterStudentInfo = {
  id: string;
  nis: string;
  nama: string;
  rombel: string;
  tingkat: number;
  jurusan: string;
  angkatan: number;
  status: string;
  studentRef: string | null;
};

export type OpenChargeItem = {
  id: string;
  studentId: string | null;
  studentRef: string;
  jenis: PembiayaanJenis;
  period: string;
  amount: number;
  paid: number;
  remaining: number;
  createdAt: Date;
};

export type AllocationItem = {
  chargeId: string;
  nominal: number;
};

export type CounterPaymentRecord = {
  id: string;
  studentId: string | null;
  studentNis?: string;
  studentNama?: string;
  studentRombel?: string;
  chargeId: string;
  amount: number;
  reference: string;
  receiptNo: string;
  metode: PaymentMetode;
  tanggalBayar: Date;
  buktiPath: string | null;
  recordedBy: string;
  status: string;
  voidedBy: string | null;
  reason: string | null;
  allocations: AllocationItem[];
};

export interface CounterPaymentStore {
  transaction<T>(fn: (db: CounterPaymentStore) => Promise<T>): Promise<T>;
  findStudentById(id: string): Promise<CounterStudentInfo | null>;
  listStudentOpenCharges(student: CounterStudentInfo): Promise<OpenChargeItem[]>;
  nextReceiptNo(tahun: number): Promise<string>;
  createPayment(payment: CounterPaymentRecord): Promise<CounterPaymentRecord>;
  findPaymentById(id: string): Promise<CounterPaymentRecord | null>;
  updatePaymentVoided(id: string, input: { voidedBy: string; reason: string }): Promise<CounterPaymentRecord>;
  listTodayPayments(wibDatePrefix: string): Promise<CounterPaymentRecord[]>;
  listStudentPayments(student: CounterStudentInfo): Promise<CounterPaymentRecord[]>;
  audit(entry: { targetId: string; action: string; actorId: string }): Promise<void>;
}

export class CounterMemoryStore implements CounterPaymentStore {
  readonly students = new Map<string, CounterStudentInfo>();
  readonly charges: {
    id: string;
    studentId: string | null;
    studentRef: string;
    jenis: PembiayaanJenis;
    period: string;
    amount: number;
    createdAt: Date;
  }[] = [];
  readonly payments: CounterPaymentRecord[] = [];
  readonly seqByYear = new Map<number, number>();
  readonly audits: { targetId: string; action: string; actorId: string }[] = [];

  async transaction<T>(fn: (db: CounterPaymentStore) => Promise<T>): Promise<T> {
    return fn(this);
  }
  async findStudentById(id: string) {
    return this.students.get(id) ?? null;
  }
  async listStudentOpenCharges(student: CounterStudentInfo): Promise<OpenChargeItem[]> {
    const owned = this.charges.filter(
      c => c.studentId === student.id || (student.studentRef && c.studentRef === student.studentRef),
    );
    return owned.map(c => {
      const paid = this.payments
        .filter(p => p.status === "DITERIMA" || p.status === "VERIFIED")
        .flatMap(p => p.allocations)
        .filter(a => a.chargeId === c.id)
        .reduce((s, a) => s + a.nominal, 0);
      return {
        id: c.id,
        studentId: c.studentId,
        studentRef: c.studentRef,
        jenis: c.jenis,
        period: c.period,
        amount: c.amount,
        paid,
        remaining: Math.max(0, c.amount - paid),
        createdAt: c.createdAt,
      };
    });
  }
  async nextReceiptNo(tahun: number): Promise<string> {
    const next = (this.seqByYear.get(tahun) ?? 0) + 1;
    this.seqByYear.set(tahun, next);
    return formatReceiptNo(tahun, next);
  }
  async createPayment(payment: CounterPaymentRecord): Promise<CounterPaymentRecord> {
    const copy = { ...payment, allocations: payment.allocations.map(a => ({ ...a })) };
    this.payments.push(copy);
    return copy;
  }
  async findPaymentById(id: string) {
    const found = this.payments.find(p => p.id === id);
    return found ? { ...found, allocations: found.allocations.map(a => ({ ...a })) } : null;
  }
  async updatePaymentVoided(id: string, input: { voidedBy: string; reason: string }) {
    const idx = this.payments.findIndex(p => p.id === id);
    if (idx < 0) throw new DomainError(404, "Pembayaran tidak ditemukan");
    const updated: CounterPaymentRecord = {
      ...this.payments[idx],
      status: "DIBATALKAN",
      voidedBy: input.voidedBy,
      reason: input.reason,
    };
    this.payments[idx] = updated;
    return { ...updated, allocations: updated.allocations.map(a => ({ ...a })) };
  }
  async listTodayPayments(wibDatePrefix: string): Promise<CounterPaymentRecord[]> {
    return this.payments
      .filter(p => toWibDateKey(p.tanggalBayar) === wibDatePrefix)
      .map(p => ({ ...p, allocations: p.allocations.map(a => ({ ...a })) }));
  }
  async listStudentPayments(student: CounterStudentInfo): Promise<CounterPaymentRecord[]> {
    return this.payments
      .filter(p => p.studentId === student.id)
      .map(p => ({ ...p, allocations: p.allocations.map(a => ({ ...a })) }));
  }
  async audit(entry: { targetId: string; action: string; actorId: string }) {
    this.audits.push(entry);
  }
}

export function formatReceiptNo(tahun: number, urut: number): string {
  return `KW/${tahun}/${String(urut).padStart(5, "0")}`;
}

export function toWibDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Jakarta",
  }).formatToParts(date);
  const y = parts.find(p => p.type === "year")?.value ?? "2026";
  const m = parts.find(p => p.type === "month")?.value ?? "01";
  const d = parts.find(p => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function periodChronologyKey(jenis: PembiayaanJenis, period: string): string {
  if (/^\d{4}-\d{2}$/.test(period)) return `${period}-10`;
  const pangkal = /^PANGKAL-(\d{4})$/.exec(period);
  if (pangkal) return `${pangkal[1]}-07-00`;
  const ta = /^(\d{4})\/\d{4}$/.exec(period);
  if (ta) return `${ta[1]}-07-05`;
  return `9999-99-${jenis}`;
}

export function sortOpenChargesOldestFirst<
  T extends { jenis: PembiayaanJenis; period: string; remaining: number; createdAt: Date },
>(charges: readonly T[]): T[] {
  return charges
    .filter(c => c.remaining > 0)
    .sort((a, b) => {
      const ka = periodChronologyKey(a.jenis, a.period);
      const kb = periodChronologyKey(b.jenis, b.period);
      if (ka !== kb) return ka.localeCompare(kb);
      return a.createdAt.getTime() - b.createdAt.getTime();
    });
}

export function computeOldestAllocations(
  candidates: readonly { id: string; jenis: PembiayaanJenis; period: string; remaining: number; createdAt: Date }[],
  nominal: number,
): AllocationItem[] {
  if (!Number.isSafeInteger(nominal) || nominal <= 0 || nominal > 2_000_000_000) {
    throw new DomainError(400, "Nominal pembayaran harus bilangan bulat lebih dari nol");
  }
  const ordered = sortOpenChargesOldestFirst(candidates);
  const totalOpen = ordered.reduce((s, c) => s + c.remaining, 0);
  if (totalOpen === 0) {
    throw new DomainError(409, "Tidak ada tunggakan terbuka untuk tagihan yang dipilih");
  }
  if (nominal > totalOpen) {
    throw new DomainError(409, "Nominal melebihi total tunggakan yang dipilih");
  }
  let left = nominal;
  const result: AllocationItem[] = [];
  for (const c of ordered) {
    if (left <= 0) break;
    const take = Math.min(left, c.remaining);
    if (take > 0) {
      result.push({ chargeId: c.id, nominal: take });
      left -= take;
    }
  }
  return result;
}

export async function recordCounterPayment(
  db: CounterPaymentStore,
  actor: Actor,
  input: {
    studentId: string;
    chargeIds?: string[];
    amount: number;
    metode: PaymentMetode;
    reference?: string;
    buktiPath?: string | null;
  },
): Promise<CounterPaymentRecord> {
  if (actor.role !== "tu_staff" && !isTuHeadRole(actor.role)) {
    throw new DomainError(403, "Input pembayaran loket hanya untuk Staff TU atau Kepala TU");
  }
  if (input.metode !== "TUNAI" && input.metode !== "TRANSFER") {
    throw new DomainError(400, "Metode pembayaran harus TUNAI atau TRANSFER");
  }
  if (process.env.FINANCE_MANUAL_ENTRY_ENABLED === "false") {
    throw new DomainError(503, "Input pembayaran manual sedang dinonaktifkan");
  }

  return db.transaction(async tx => {
    const student = await tx.findStudentById(input.studentId);
    if (!student) throw new DomainError(404, "Murid tidak ditemukan");

    const allOpen = await tx.listStudentOpenCharges(student);
    const chosen =
      input.chargeIds && input.chargeIds.length > 0
        ? allOpen.filter(c => input.chargeIds!.includes(c.id))
        : allOpen;

    if (input.chargeIds && input.chargeIds.length > 0 && chosen.length === 0) {
      throw new DomainError(404, "Tagihan yang dipilih tidak ditemukan untuk murid ini");
    }

    const allocations = computeOldestAllocations(chosen, input.amount);
    const now = new Date();
    const wibYear = Number(toWibDateKey(now).slice(0, 4));
    const receiptNo = await tx.nextReceiptNo(wibYear);
    const cleanRef = input.reference?.trim() || receiptNo;

    const record: CounterPaymentRecord = {
      id: randomUUID(),
      studentId: student.id,
      studentNis: student.nis,
      studentNama: student.nama,
      studentRombel: student.rombel,
      chargeId: allocations[0].chargeId,
      amount: input.amount,
      reference: cleanRef,
      receiptNo,
      metode: input.metode,
      tanggalBayar: now,
      buktiPath: input.buktiPath ?? null,
      recordedBy: actor.subject,
      status: "DITERIMA",
      voidedBy: null,
      reason: null,
      allocations,
    };

    const created = await tx.createPayment(record);
    await tx.audit({
      targetId: created.id,
      action: "COUNTER_PAYMENT_RECEIVED",
      actorId: actor.subject,
    });
    return created;
  });
}

export async function voidCounterPayment(
  db: CounterPaymentStore,
  actor: Actor,
  paymentId: string,
  reason: unknown,
): Promise<CounterPaymentRecord> {
  if (!isTuHeadRole(actor.role)) {
    throw new DomainError(403, "Pembatalan pembayaran hanya dapat dilakukan Kepala TU");
  }
  if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 200) {
    throw new DomainError(400, "Alasan pembatalan wajib diisi");
  }
  return db.transaction(async tx => {
    const existing = await tx.findPaymentById(paymentId);
    if (!existing) throw new DomainError(404, "Pembayaran tidak ditemukan");
    if (existing.status !== "DITERIMA" && existing.status !== "VERIFIED") {
      throw new DomainError(409, "Pembayaran sudah dibatalkan atau tidak berstatus DITERIMA");
    }
    const updated = await tx.updatePaymentVoided(paymentId, {
      voidedBy: actor.subject,
      reason: reason.trim(),
    });
    await tx.audit({
      targetId: updated.id,
      action: "COUNTER_PAYMENT_VOIDED",
      actorId: actor.subject,
    });
    return updated;
  });
}

export async function listTodayCounterPayments(
  db: CounterPaymentStore,
  actor: Actor,
): Promise<CounterPaymentRecord[]> {
  if (actor.role !== "tu_staff" && !isTuHeadRole(actor.role) && actor.role !== "principal") {
    throw new DomainError(403, "Akses ditolak");
  }
  return db.listTodayPayments(toWibDateKey(new Date()));
}
