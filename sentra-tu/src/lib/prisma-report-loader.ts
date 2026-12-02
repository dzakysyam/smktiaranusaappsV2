import { prisma } from "./prisma";
import {
  buildPeriodFinanceReport,
  type PeriodFinanceFilter,
  type ReportSourceRow,
} from "./finance-report";
import { legacyKindToJenis, type PembiayaanJenis } from "./tariffs";
import { DomainError, isTuHeadRole, type Actor } from "./workflow";

export function parseReportFilter(sp: URLSearchParams): PeriodFinanceFilter {
  const jenisRaw = sp.get("jenis") ?? "ALL";
  const jenis =
    jenisRaw === "PANGKAL" || jenisRaw === "SPP" || jenisRaw === "KEGIATAN" ? jenisRaw : "ALL";
  const scopeRaw = sp.get("scope") ?? "semester";
  const scope =
    scopeRaw === "monthly" || scopeRaw === "semester" || scopeRaw === "yearly" || scopeRaw === "calendar_year"
      ? scopeRaw
      : "semester";
  const angkatanRaw = sp.get("angkatan");
  const tingkatRaw = sp.get("tingkat");
  const cyRaw = sp.get("calendarYear");

  return {
    jenis,
    scope,
    month: sp.get("month") ?? undefined,
    semester: sp.get("semester") === "genap" ? "genap" : "ganjil",
    tahunAjaran: sp.get("tahunAjaran") ?? "2026/2027",
    calendarYear: cyRaw ? Number(cyRaw) : undefined,
    angkatan: angkatanRaw ? Number(angkatanRaw) : undefined,
    tingkat: tingkatRaw ? Number(tingkatRaw) : undefined,
    jurusan: sp.get("jurusan") ?? undefined,
    rombel: sp.get("rombel") ?? undefined,
  };
}

export async function loadPeriodFinanceReportFromDb(actor: Actor, filter: PeriodFinanceFilter) {
  if (actor.role !== "tu_staff" && !isTuHeadRole(actor.role) && actor.role !== "principal") {
    throw new DomainError(403, "Akses ditolak");
  }

  const charges = await prisma.studentCharge.findMany({
    where: { student: { is: { deletedAt: null } } },
    include: {
      student: {
        select: {
          id: true,
          nis: true,
          nama: true,
          angkatan: true,
          jurusan: true,
          tingkat: true,
          rombel: true,
        },
      },
      allocations: {
        include: {
          payment: { select: { status: true, tanggalBayar: true } },
        },
      },
      payments: {
        select: { amount: true, status: true, tanggalBayar: true },
      },
    },
    take: 5000,
  });

  const rows: ReportSourceRow[] = [];
  for (const c of charges) {
    if (!c.student) continue;
    const acceptedPayments =
      c.allocations.length > 0
        ? c.allocations
            .filter(a => a.payment.status === "DITERIMA" || a.payment.status === "VERIFIED")
            .map(a => ({ amount: a.nominal, tanggalBayar: a.payment.tanggalBayar }))
        : c.payments
            .filter(p => p.status === "DITERIMA" || p.status === "VERIFIED")
            .map(p => ({ amount: p.amount, tanggalBayar: p.tanggalBayar }));

    rows.push({
      studentId: c.student.id,
      nis: c.student.nis,
      nama: c.student.nama,
      angkatan: c.student.angkatan,
      jurusan: c.student.jurusan,
      tingkat: c.student.tingkat,
      rombel: c.student.rombel,
      chargeId: c.id,
      jenis: (c.jenis as PembiayaanJenis | null) ?? legacyKindToJenis(c.kind),
      period: c.period,
      tahunAjaran: c.tahunAjaran,
      amount: c.amount,
      acceptedPayments,
    });
  }

  return buildPeriodFinanceReport(rows, filter);
}
