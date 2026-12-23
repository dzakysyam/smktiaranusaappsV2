import { prisma } from "./prisma";
import { legacyKindToJenis, type PembiayaanJenis } from "./tariffs";
import {
  buildAllStudentsArrears,
  buildStudentRecap,
  type RecapChargeInput,
  type RecapStudentMeta,
} from "./student-recap";
import { DomainError, isTuHeadRole, type Actor } from "./workflow";

function assertRecapAccess(actor: Actor) {
  if (actor.role !== "tu_staff" && !isTuHeadRole(actor.role) && actor.role !== "principal") {
    throw new DomainError(403, "Akses ditolak");
  }
}

export async function loadStudentRecapFromDb(actor: Actor, studentId: string) {
  assertRecapAccess(actor);
  const student = await prisma.student.findFirst({
    where: { id: studentId, deletedAt: null },
  });
  if (!student) throw new DomainError(404, "Murid tidak ditemukan");

  const charges = await prisma.studentCharge.findMany({
    where: {
      OR: [
        { studentId: student.id },
        ...(student.studentRef ? [{ studentRef: student.studentRef }] : []),
      ],
    },
    include: {
      allocations: { include: { payment: { select: { status: true } } } },
      payments: { select: { amount: true, status: true } },
    },
    orderBy: [{ period: "asc" }, { createdAt: "asc" }],
  });

  const mapped: RecapChargeInput[] = charges.map(c => {
    const paid =
      c.allocations.length > 0
        ? c.allocations
            .filter(a => a.payment.status === "DITERIMA" || a.payment.status === "VERIFIED")
            .reduce((s, a) => s + a.nominal, 0)
        : c.payments
            .filter(p => p.status === "DITERIMA" || p.status === "VERIFIED")
            .reduce((s, p) => s + p.amount, 0);
    const pending = c.payments
      .filter(p => p.status === "PENDING")
      .reduce((s, p) => s + p.amount, 0);
    return {
      id: c.id,
      jenis: (c.jenis as PembiayaanJenis | null) ?? legacyKindToJenis(c.kind),
      period: c.period,
      tahunAjaran: c.tahunAjaran,
      tingkatSaatTerbit: c.tingkatSaatTerbit,
      amount: c.amount,
      paid,
      pending,
    };
  });

  const meta: RecapStudentMeta = {
    id: student.id,
    nis: student.nis,
    nama: student.nama,
    angkatan: student.angkatan,
    jurusan: student.jurusan,
    tingkat: student.tingkat,
    rombel: student.rombel,
    status: student.status,
  };

  return {
    recap: buildStudentRecap(meta, mapped),
    charges: mapped,
  };
}

export async function loadAllStudentsArrearsFromDb(
  actor: Actor,
  filter?: {
    jenis?: PembiayaanJenis;
    tahunAjaran?: string;
    angkatan?: number;
    tingkat?: number;
    jurusan?: string;
    rombel?: string;
    status?: string;
  },
) {
  assertRecapAccess(actor);
  const students = await prisma.student.findMany({
    where: {
      deletedAt: null,
      angkatan: filter?.angkatan || undefined,
      tingkat: filter?.tingkat || undefined,
      jurusan: filter?.jurusan || undefined,
      rombel: filter?.rombel || undefined,
      status: filter?.status || undefined,
    },
    include: {
      charges: {
        include: {
          allocations: { include: { payment: { select: { status: true } } } },
          payments: { select: { amount: true, status: true } },
        },
      },
    },
    orderBy: { nis: "asc" },
  });

  const entries = students.map(s => ({
    student: {
      id: s.id,
      nis: s.nis,
      nama: s.nama,
      angkatan: s.angkatan,
      jurusan: s.jurusan,
      tingkat: s.tingkat,
      rombel: s.rombel,
      status: s.status,
    },
    charges: s.charges.map(c => {
      const paid =
        c.allocations.length > 0
          ? c.allocations
              .filter(a => a.payment.status === "DITERIMA" || a.payment.status === "VERIFIED")
              .reduce((sum, a) => sum + a.nominal, 0)
          : c.payments
              .filter(p => p.status === "DITERIMA" || p.status === "VERIFIED")
              .reduce((sum, p) => sum + p.amount, 0);
      return {
        id: c.id,
        jenis: (c.jenis as PembiayaanJenis | null) ?? legacyKindToJenis(c.kind),
        period: c.period,
        tahunAjaran: c.tahunAjaran,
        tingkatSaatTerbit: c.tingkatSaatTerbit,
        amount: c.amount,
        paid,
        pending: 0,
      };
    }),
  }));

  return buildAllStudentsArrears(entries, filter);
}
