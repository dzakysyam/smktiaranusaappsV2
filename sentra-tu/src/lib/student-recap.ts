import { academicYearMonths, type PembiayaanJenis } from "./tariffs";

export type RecapChargeInput = {
  id: string;
  jenis: PembiayaanJenis;
  period: string;
  tahunAjaran: string | null;
  tingkatSaatTerbit: number | null;
  amount: number;
  paid: number;
  pending: number;
};

export type RecapStudentMeta = {
  id: string;
  nis: string;
  nama: string;
  angkatan: number;
  jurusan: string;
  tingkat: number;
  rombel: string;
  status: string;
};

export type ChargeStatusText = "Lunas" | "Sebagian" | "Belum bayar" | "Tidak ada tagihan";

export type SppGridMonth = {
  period: string;
  monthLabel: string;
  chargeId: string | null;
  billed: number;
  paid: number;
  remaining: number;
  status: ChargeStatusText;
};

export type SppAcademicGrid = {
  tahunAjaran: string;
  months: SppGridMonth[];
};

const MONTH_SHORT: Readonly<Record<string, string>> = {
  "07": "Jul",
  "08": "Agu",
  "09": "Sep",
  "10": "Okt",
  "11": "Nov",
  "12": "Des",
  "01": "Jan",
  "02": "Feb",
  "03": "Mar",
  "04": "Apr",
  "05": "Mei",
  "06": "Jun",
};

function inferAcademicYearFromMonth(period: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(period);
  if (!m) return "Lainnya";
  const y = Number(m[1]);
  const mo = Number(m[2]);
  return mo >= 7 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
}

export function computeStatusLabel(billed: number, paid: number): ChargeStatusText {
  if (billed <= 0) return "Tidak ada tagihan";
  if (paid >= billed) return "Lunas";
  if (paid > 0) return "Sebagian";
  return "Belum bayar";
}

export function buildStudentRecap(student: RecapStudentMeta, charges: readonly RecapChargeInput[]) {
  const billed = charges.reduce((s, c) => s + c.amount, 0);
  const paid = charges.reduce((s, c) => s + c.paid, 0);
  const remaining = Math.max(0, billed - paid);
  const percentText = billed > 0 ? `${((paid / billed) * 100).toFixed(1)}%` : "Tidak ada tagihan";

  const jenisList: PembiayaanJenis[] = ["PANGKAL", "SPP", "KEGIATAN"];
  const byJenis = jenisList.map(jenis => {
    const items = charges.filter(c => c.jenis === jenis);
    const jBilled = items.reduce((s, c) => s + c.amount, 0);
    const jPaid = items.reduce((s, c) => s + c.paid, 0);
    return {
      jenis,
      billed: jBilled,
      paid: jPaid,
      remaining: Math.max(0, jBilled - jPaid),
      status: computeStatusLabel(jBilled, jPaid),
    };
  });

  const sppCharges = charges.filter(c => c.jenis === "SPP" && /^\d{4}-\d{2}$/.test(c.period));
  const taSet = new Set<string>();
  for (const c of sppCharges) {
    taSet.add(c.tahunAjaran || inferAcademicYearFromMonth(c.period));
  }
  const sortedTas = [...taSet].filter(ta => /^\d{4}\/\d{4}$/.test(ta)).sort();
  const chargeByPeriod = new Map(sppCharges.map(c => [c.period, c]));

  const sppGrids: SppAcademicGrid[] = sortedTas.map(tahunAjaran => {
    const months = academicYearMonths(tahunAjaran).map(period => {
      const ch = chargeByPeriod.get(period);
      const mm = period.slice(5, 7);
      const monthLabel = `${MONTH_SHORT[mm] ?? mm} ${period.slice(2, 4)}`;
      if (!ch) {
        return {
          period,
          monthLabel,
          chargeId: null,
          billed: 0,
          paid: 0,
          remaining: 0,
          status: "Tidak ada tagihan" as const,
        };
      }
      return {
        period,
        monthLabel,
        chargeId: ch.id,
        billed: ch.amount,
        paid: ch.paid,
        remaining: Math.max(0, ch.amount - ch.paid),
        status: computeStatusLabel(ch.amount, ch.paid),
      };
    });
    return { tahunAjaran, months };
  });

  const carriedOverMap = new Map<number, number>();
  for (const c of charges) {
    const rem = Math.max(0, c.amount - c.paid);
    if (rem > 0 && c.tingkatSaatTerbit && c.tingkatSaatTerbit < student.tingkat) {
      carriedOverMap.set(
        c.tingkatSaatTerbit,
        (carriedOverMap.get(c.tingkatSaatTerbit) ?? 0) + rem,
      );
    }
  }
  const carriedOverArrears = [...carriedOverMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([tingkat, total]) => ({
      tingkat,
      label: `Tunggakan kelas ${tingkat}`,
      remaining: total,
    }));

  return {
    student,
    totals: {
      billed,
      paid,
      remaining,
      percent: billed > 0 ? Math.round((paid / billed) * 1000) / 10 : null,
      percentText,
    },
    byJenis,
    sppGrids,
    carriedOverArrears,
  };
}

export type ArrearSummaryRow = {
  studentId: string;
  nis: string;
  nama: string;
  angkatan: number;
  tingkat: number;
  jurusan: string;
  rombel: string;
  status: string;
  pangkalArrears: number;
  sppMonthsDue: number;
  sppArrears: number;
  kegiatanArrears: number;
  totalBilled?: number;
  totalPaid?: number;
  totalArrears: number;
};

export function buildAllStudentsArrears(
  entries: readonly { student: RecapStudentMeta; charges: readonly RecapChargeInput[] }[],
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
  const rows: ArrearSummaryRow[] = [];

  for (const entry of entries) {
    const s = entry.student;
    if (filter?.angkatan && s.angkatan !== filter.angkatan) continue;
    if (filter?.tingkat && s.tingkat !== filter.tingkat) continue;
    if (filter?.jurusan && s.jurusan !== filter.jurusan) continue;
    if (filter?.rombel && s.rombel !== filter.rombel) continue;
    if (filter?.status && s.status !== filter.status) continue;

    let pangkalArrears = 0;
    let sppArrears = 0;
    let sppMonthsDue = 0;
    let kegiatanArrears = 0;
    let totalBilled = 0;
    let totalPaid = 0;

    for (const c of entry.charges) {
      if (filter?.jenis && c.jenis !== filter.jenis) continue;
      // Tahun efektif: utamakan yang terisi; SPP tanpa tahun diturunkan dari bulan tagihan.
      const effectiveYear = c.tahunAjaran || (c.jenis === "SPP" ? inferAcademicYearFromMonth(c.period) : null);
      if (filter?.tahunAjaran && effectiveYear && effectiveYear !== filter.tahunAjaran) continue;
      totalBilled += c.amount;
      totalPaid += c.paid;
      const rem = Math.max(0, c.amount - c.paid);
      if (rem <= 0) continue;
      if (c.jenis === "PANGKAL") pangkalArrears += rem;
      else if (c.jenis === "SPP") {
        sppArrears += rem;
        sppMonthsDue += 1;
      } else {
        kegiatanArrears += rem;
      }
    }

    const totalArrears = pangkalArrears + sppArrears + kegiatanArrears;
    if (totalArrears <= 0) continue;

    rows.push({
      studentId: s.id,
      nis: s.nis,
      nama: s.nama,
      angkatan: s.angkatan,
      tingkat: s.tingkat,
      jurusan: s.jurusan,
      rombel: s.rombel,
      status: s.status,
      pangkalArrears,
      sppMonthsDue,
      sppArrears,
      kegiatanArrears,
      totalBilled,
      totalPaid,
      totalArrears,
    });
  }

  rows.sort((a, b) => b.totalArrears - a.totalArrears || a.nis.localeCompare(b.nis));

  const totals = rows.reduce(
    (acc, r) => ({
      pangkalArrears: acc.pangkalArrears + r.pangkalArrears,
      sppMonthsDue: acc.sppMonthsDue + r.sppMonthsDue,
      sppArrears: acc.sppArrears + r.sppArrears,
      kegiatanArrears: acc.kegiatanArrears + r.kegiatanArrears,
      totalBilled: acc.totalBilled + (r.totalBilled ?? 0),
      totalPaid: acc.totalPaid + (r.totalPaid ?? 0),
      totalArrears: acc.totalArrears + r.totalArrears,
    }),
    { pangkalArrears: 0, sppMonthsDue: 0, sppArrears: 0, kegiatanArrears: 0, totalBilled: 0, totalPaid: 0, totalArrears: 0 },
  );

  return { rows, totals };
}
