import { academicYearMonths, type PembiayaanJenis } from "./tariffs";

export type ReportJenisFilter = "ALL" | PembiayaanJenis;
export type ReportScope = "monthly" | "semester" | "yearly" | "calendar_year";

export type ReportSourceRow = {
  studentId: string;
  nis: string;
  nama: string;
  angkatan: number;
  jurusan: string;
  tingkat: number;
  rombel: string;
  chargeId: string;
  jenis: PembiayaanJenis;
  period: string;
  tahunAjaran: string | null;
  amount: number;
  acceptedPayments: { amount: number; tanggalBayar: Date }[];
};

export type PeriodFinanceFilter = {
  jenis: ReportJenisFilter;
  scope: ReportScope;
  month?: string; // YYYY-MM
  semester?: "ganjil" | "genap";
  tahunAjaran?: string; // YYYY/YYYY
  calendarYear?: number;
  angkatan?: number;
  tingkat?: number;
  jurusan?: string;
  rombel?: string;
};

export type MonthlyBreakdownRow = {
  month: string;
  label: string;
  billed: number;
  received: number;
  cashInPeriod: number;
  arrears: number;
  percent: number | null;
  percentText: string;
};

export type RombelBreakdownRow = {
  rombel: string;
  angkatan: number;
  jurusan: string;
  tingkat: number;
  studentCount: number;
  billed: number;
  received: number;
  arrears: number;
  percent: number | null;
  percentText: string;
};

export type ReportStudentRow = {
  studentId: string;
  nis: string;
  nama: string;
  rombel: string;
  billed: number;
  received: number;
  arrears: number;
  percentText: string;
  status: "Lunas" | "Sebagian" | "Belum bayar";
};

export type FinancePeriodReport = {
  title: string;
  periodLabel: string;
  fileSlug: string;
  filter: PeriodFinanceFilter;
  totals: {
    billed: number;
    received: number;
    cashInPeriod: number;
    arrears: number;
    percent: number | null;
    percentText: string;
  };
  byJenis: {
    jenis: PembiayaanJenis;
    billed: number;
    received: number;
    arrears: number;
    percent: number | null;
    percentText: string;
  }[];
  studentStatus: {
    total: number;
    paidFull: number;
    partial: number;
    unpaid: number;
    paidFullPct: string;
    partialPct: string;
    unpaidPct: string;
  };
  monthlySeries: MonthlyBreakdownRow[];
  byRombel: RombelBreakdownRow[];
  studentDetails: ReportStudentRow[];
  definitions: {
    ditagihkan: string;
    diterima: string;
    penerimaanKas: string;
    tunggakan: string;
    persentase: string;
    statusMurid: string;
  };
};

const MONTH_NAME: Readonly<Record<string, string>> = {
  "01": "Jan",
  "02": "Feb",
  "03": "Mar",
  "04": "Apr",
  "05": "Mei",
  "06": "Jun",
  "07": "Jul",
  "08": "Agu",
  "09": "Sep",
  "10": "Okt",
  "11": "Nov",
  "12": "Des",
};

function wibMonthOf(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    timeZone: "Asia/Jakarta",
  }).formatToParts(d);
  const y = parts.find(p => p.type === "year")?.value ?? "2026";
  const m = parts.find(p => p.type === "month")?.value ?? "01";
  return `${y}-${m}`;
}

export function formatPercentOneDecimal(received: number, billed: number): {
  percent: number | null;
  percentText: string;
} {
  if (billed <= 0) return { percent: null, percentText: "Tidak ada tagihan" };
  const pct = Math.round((received / billed) * 1000) / 10;
  return { percent: pct, percentText: `${pct.toFixed(1)}%` };
}

function resolveTargetMonths(filter: PeriodFinanceFilter): {
  months: string[];
  targetTa: string;
  scopeSlug: string;
  periodSlug: string;
  periodLabel: string;
} {
  if (filter.scope === "monthly") {
    const m = filter.month && /^\d{4}-\d{2}$/.test(filter.month) ? filter.month : wibMonthOf(new Date());
    const y = Number(m.slice(0, 4));
    const mo = Number(m.slice(5, 7));
    const ta = mo >= 7 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
    return {
      months: [m],
      targetTa: filter.tahunAjaran || ta,
      scopeSlug: "Bulanan",
      periodSlug: m,
      periodLabel: `Bulan ${MONTH_NAME[m.slice(5, 7)] ?? m.slice(5, 7)} ${y}`,
    };
  }
  if (filter.scope === "calendar_year") {
    const cy = filter.calendarYear ?? new Date().getFullYear();
    const months = Array.from({ length: 12 }, (_, i) => `${cy}-${String(i + 1).padStart(2, "0")}`);
    return {
      months,
      targetTa: `${cy}/${cy + 1}`,
      scopeSlug: "Tahun-Kalender",
      periodSlug: String(cy),
      periodLabel: `Tahun Kalender ${cy}`,
    };
  }
  const ta = filter.tahunAjaran && /^\d{4}\/\d{4}$/.test(filter.tahunAjaran) ? filter.tahunAjaran : "2026/2027";
  const allTaMonths = academicYearMonths(ta);
  if (filter.scope === "semester") {
    const sem = filter.semester === "genap" ? "genap" : "ganjil";
    const months = sem === "ganjil" ? allTaMonths.slice(0, 6) : allTaMonths.slice(6, 12);
    return {
      months,
      targetTa: ta,
      scopeSlug: `Semester-${sem === "ganjil" ? "Ganjil" : "Genap"}`,
      periodSlug: ta.replace("/", "-"),
      periodLabel: `Semester ${sem === "ganjil" ? "Ganjil" : "Genap"} ${ta}`,
    };
  }
  return {
    months: allTaMonths,
    targetTa: ta,
    scopeSlug: "Tahun-Ajaran",
    periodSlug: ta.replace("/", "-"),
    periodLabel: `Tahun Ajaran ${ta}`,
  };
}

function chargeBelongsToPeriod(
  row: ReportSourceRow,
  months: readonly string[],
  targetTa: string,
  scope: ReportScope,
): boolean {
  if (row.jenis === "SPP") {
    return months.includes(row.period);
  }
  const ta = row.tahunAjaran || (row.period.startsWith("PANGKAL-") ? `${row.period.slice(8)}/${Number(row.period.slice(8)) + 1}` : row.period);
  if (scope === "monthly") {
    return ta === targetTa;
  }
  return ta === targetTa;
}

export function buildPeriodFinanceReport(
  sourceRows: readonly ReportSourceRow[],
  filter: PeriodFinanceFilter,
): FinancePeriodReport {
  const resolved = resolveTargetMonths(filter);
  const monthSet = new Set(resolved.months);

  const studentFiltered = sourceRows.filter(r => {
    if (filter.angkatan && r.angkatan !== filter.angkatan) return false;
    if (filter.tingkat && r.tingkat !== filter.tingkat) return false;
    if (filter.jurusan && r.jurusan !== filter.jurusan) return false;
    if (filter.rombel && r.rombel !== filter.rombel) return false;
    return true;
  });

  const jenisFiltered = studentFiltered.filter(r => (filter.jenis === "ALL" ? true : r.jenis === filter.jenis));
  const inPeriod = jenisFiltered.filter(r =>
    chargeBelongsToPeriod(r, resolved.months, resolved.targetTa, filter.scope),
  );

  // Penerimaan kas periode dihitung berdasarkan tanggalBayar pada rentang bulan terpilih
  const cashInPeriod = jenisFiltered.reduce(
    (sum, r) =>
      sum +
      r.acceptedPayments
        .filter(p => monthSet.has(wibMonthOf(p.tanggalBayar)))
        .reduce((s, p) => s + p.amount, 0),
    0,
  );

  const sumChargeReceived = (r: ReportSourceRow) =>
    Math.min(
      r.amount,
      r.acceptedPayments.reduce((s, p) => s + p.amount, 0),
    );

  const billed = inPeriod.reduce((s, r) => s + r.amount, 0);
  const received = inPeriod.reduce((s, r) => s + sumChargeReceived(r), 0);
  const arrears = Math.max(0, billed - received);
  const totalPct = formatPercentOneDecimal(received, billed);

  const jenisOrder: PembiayaanJenis[] = ["PANGKAL", "SPP", "KEGIATAN"];
  const byJenis = jenisOrder.map(j => {
    const items = studentFiltered
      .filter(r => r.jenis === j)
      .filter(r => chargeBelongsToPeriod(r, resolved.months, resolved.targetTa, filter.scope));
    const jb = items.reduce((s, r) => s + r.amount, 0);
    const jr = items.reduce((s, r) => s + sumChargeReceived(r), 0);
    const pct = formatPercentOneDecimal(jr, jb);
    return {
      jenis: j,
      billed: jb,
      received: jr,
      arrears: Math.max(0, jb - jr),
      percent: pct.percent,
      percentText: pct.percentText,
    };
  });

  const monthlySeries: MonthlyBreakdownRow[] = resolved.months.map(m => {
    const items = inPeriod.filter(r => (r.jenis === "SPP" ? r.period === m : resolved.months[0] === m));
    const mb = items.reduce((s, r) => s + r.amount, 0);
    const mr = items.reduce((s, r) => s + sumChargeReceived(r), 0);
    const mCash = jenisFiltered.reduce(
      (s, r) =>
        s +
        r.acceptedPayments
          .filter(p => wibMonthOf(p.tanggalBayar) === m)
          .reduce((x, p) => x + p.amount, 0),
      0,
    );
    const pct = formatPercentOneDecimal(mr, mb);
    const mo = m.slice(5, 7);
    return {
      month: m,
      label: `${MONTH_NAME[mo] ?? mo} ${m.slice(2, 4)}`,
      billed: mb,
      received: mr,
      cashInPeriod: mCash,
      arrears: Math.max(0, mb - mr),
      percent: pct.percent,
      percentText: pct.percentText,
    };
  });

  const byStudentMap = new Map<string, ReportStudentRow>();
  for (const r of inPeriod) {
    const cur = byStudentMap.get(r.studentId) ?? {
      studentId: r.studentId,
      nis: r.nis,
      nama: r.nama,
      rombel: r.rombel,
      billed: 0,
      received: 0,
      arrears: 0,
      percentText: "Tidak ada tagihan",
      status: "Belum bayar" as const,
    };
    cur.billed += r.amount;
    cur.received += sumChargeReceived(r);
    cur.arrears = Math.max(0, cur.billed - cur.received);
    cur.percentText = formatPercentOneDecimal(cur.received, cur.billed).percentText;
    cur.status = cur.received >= cur.billed ? "Lunas" : cur.received > 0 ? "Sebagian" : "Belum bayar";
    byStudentMap.set(r.studentId, cur);
  }
  const studentDetails = [...byStudentMap.values()].sort(
    (a, b) => b.arrears - a.arrears || a.nis.localeCompare(b.nis),
  );

  const totalStudents = studentDetails.length;
  const paidFull = studentDetails.filter(s => s.status === "Lunas").length;
  const partial = studentDetails.filter(s => s.status === "Sebagian").length;
  const unpaid = studentDetails.filter(s => s.status === "Belum bayar").length;
  const pctOfStudents = (n: number) =>
    totalStudents > 0 ? `${((n / totalStudents) * 100).toFixed(1)}%` : "Tidak ada tagihan";

  const rombelMap = new Map<
    string,
    { rombel: string; angkatan: number; jurusan: string; tingkat: number; students: Set<string>; billed: number; received: number }
  >();
  for (const r of inPeriod) {
    const key = `${r.rombel}::${r.angkatan}`;
    const cur = rombelMap.get(key) ?? {
      rombel: r.rombel,
      angkatan: r.angkatan,
      jurusan: r.jurusan,
      tingkat: r.tingkat,
      students: new Set<string>(),
      billed: 0,
      received: 0,
    };
    cur.students.add(r.studentId);
    cur.billed += r.amount;
    cur.received += sumChargeReceived(r);
    rombelMap.set(key, cur);
  }
  const byRombel: RombelBreakdownRow[] = [...rombelMap.values()]
    .map(v => {
      const pct = formatPercentOneDecimal(v.received, v.billed);
      return {
        rombel: v.rombel,
        angkatan: v.angkatan,
        jurusan: v.jurusan,
        tingkat: v.tingkat,
        studentCount: v.students.size,
        billed: v.billed,
        received: v.received,
        arrears: Math.max(0, v.billed - v.received),
        percent: pct.percent,
        percentText: pct.percentText,
      };
    })
    .sort((a, b) => a.tingkat - b.tingkat || a.rombel.localeCompare(b.rombel));

  const jenisSlug = filter.jenis === "ALL" ? "Gabungan" : filter.jenis;
  return {
    title: `Laporan Pembiayaan ${jenisSlug === "Gabungan" ? "Semua Jenis" : jenisSlug}`,
    periodLabel: resolved.periodLabel,
    fileSlug: `Laporan-${jenisSlug}-${resolved.scopeSlug}-${resolved.periodSlug}`,
    filter,
    totals: {
      billed,
      received,
      cashInPeriod,
      arrears,
      percent: totalPct.percent,
      percentText: totalPct.percentText,
    },
    byJenis,
    studentStatus: {
      total: totalStudents,
      paidFull,
      partial,
      unpaid,
      paidFullPct: pctOfStudents(paidFull),
      partialPct: pctOfStudents(partial),
      unpaidPct: pctOfStudents(unpaid),
    },
    monthlySeries,
    byRombel,
    studentDetails,
    definitions: {
      ditagihkan:
        "Total nominal tagihan jatuh pada periode terpilih (SPP menurut bulan tagihan; Pangkal dan Kegiatan menurut tahun ajaran tagihan)",
      diterima:
        "Total pembayaran berstatus DITERIMA (atau VERIFIED lama) untuk tagihan periode terpilih, tidak termasuk pembayaran DIBATALKAN",
      penerimaanKas:
        "Total uang masuk berdasarkan tanggal pembayaran di rentang periode terpilih untuk tagihan periode mana pun",
      tunggakan: "Selisih Ditagihkan dikurangi Diterima pada periode terpilih",
      persentase: "Diterima dibagi Ditagihkan dikali 100%, satu angka desimal; jika Ditagihkan nol ditulis Tidak ada tagihan",
      statusMurid: "Lunas bila seluruh tagihan terbayar penuh, Sebagian bila ada cicilan, Belum bayar bila nol",
    },
  };
}
