import type { Letter, Report } from "./workflow";

export type Tone = "neutral" | "info" | "warning" | "danger" | "success";
export type RowKind = "surat" | "laporan";
export type RowGroup = "attention" | "draft" | "done";
export type KindTab = "all" | RowKind;
export type GroupFilter = "all" | RowGroup;

/** Metadata opsional per baris. Data resmi belum menyimpan tanggal, jadi kolom tanggal hanya muncul bila ada. */
export type RowMeta = { updatedAt: string; label?: string };

export type ActivityEntry = { id: string; at: string; text: string; tone: Tone };

export type Segment = { key: string; label: string; count: number; tone: Tone };

export type WorkRow = {
  key: string;
  kind: RowKind;
  title: string;
  party: string;
  statusLabel: string;
  tone: Tone;
  group: RowGroup;
  syncLabel: string | null;
  syncTone: Tone | null;
  updatedAt: string | null;
  action: string;
  rank: number;
};

export type ActionItem = {
  key: string;
  label: string;
  count: number;
  caption: string;
  cta: string;
  target: RowKind;
  tone: Tone;
};

export const letterStatusLabel: Record<Letter["status"], string> = {
  DRAFT: "Draf",
  SUBMITTED: "Menunggu verifikasi",
  VERIFIED: "Terverifikasi",
};

export const reportStatusLabel: Record<Report["status"], string> = {
  DRAFT: "Draf",
  SUBMITTED: "Menunggu keputusan",
  REVISION: "Perlu revisi",
  APPROVED: "Disetujui",
};

export const syncStatusLabel: Record<Report["syncStatus"], string> = {
  LOCAL: "Belum dikirim",
  PENDING: "Menunggu kirim",
  SENT: "Terkirim",
  FAILED: "Gagal terkirim",
};

const letterTone: Record<Letter["status"], Tone> = {
  DRAFT: "neutral",
  SUBMITTED: "warning",
  VERIFIED: "success",
};

const reportTone: Record<Report["status"], Tone> = {
  DRAFT: "neutral",
  SUBMITTED: "warning",
  REVISION: "danger",
  APPROVED: "success",
};

const syncTone: Record<Report["syncStatus"], Tone> = {
  LOCAL: "neutral",
  PENDING: "info",
  SENT: "success",
  FAILED: "danger",
};

export const groupLabel: Record<GroupFilter, string> = {
  all: "Semua status",
  attention: "Perlu tindakan",
  draft: "Draf",
  done: "Selesai",
};

export function percent(count: number, total: number): number | null {
  if (total <= 0) return null;
  return (count / total) * 100;
}

export function formatPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${String(rounded).replace(".", ",")}%`;
}

export function letterSegments(letters: Letter[]): Segment[] {
  const count = (status: Letter["status"]) => letters.filter(l => l.status === status).length;
  return [
    { key: "DRAFT", label: "Draf", count: count("DRAFT"), tone: "neutral" },
    { key: "SUBMITTED", label: "Menunggu verifikasi", count: count("SUBMITTED"), tone: "warning" },
    { key: "VERIFIED", label: "Terverifikasi", count: count("VERIFIED"), tone: "success" },
  ];
}

export function reportSegments(reports: Report[]): Segment[] {
  const count = (status: Report["status"]) => reports.filter(r => r.status === status).length;
  return [
    { key: "DRAFT", label: "Belum diajukan", count: count("DRAFT"), tone: "neutral" },
    { key: "SUBMITTED", label: "Menunggu keputusan", count: count("SUBMITTED"), tone: "warning" },
    { key: "REVISION", label: "Perlu revisi", count: count("REVISION"), tone: "danger" },
    { key: "APPROVED", label: "Disetujui", count: count("APPROVED"), tone: "success" },
  ];
}

export function syncSegments(reports: Report[]): Segment[] {
  const count = (status: Report["syncStatus"]) =>
    reports.filter(r => r.syncStatus === status).length;
  return [
    { key: "LOCAL", label: "Belum dikirim", count: count("LOCAL"), tone: "neutral" },
    { key: "PENDING", label: "Menunggu kirim", count: count("PENDING"), tone: "info" },
    { key: "SENT", label: "Terkirim", count: count("SENT"), tone: "success" },
    { key: "FAILED", label: "Gagal terkirim", count: count("FAILED"), tone: "danger" },
  ];
}

export function actionItems(letters: Letter[], reports: Report[]): ActionItem[] {
  const waitingLetters = letters.filter(l => l.status === "SUBMITTED").length;
  const revisions = reports.filter(r => r.status === "REVISION").length;
  const awaitingDecision = reports.filter(r => r.status === "SUBMITTED").length;
  const failed = reports.filter(r => r.syncStatus === "FAILED").length;
  return [
    {
      key: "letters",
      label: "Surat menunggu verifikasi",
      count: waitingLetters,
      caption: waitingLetters ? "Perlu diperiksa petugas lain" : "Tidak ada antrean",
      cta: "Tinjau surat",
      target: "surat",
      tone: waitingLetters ? "warning" : "neutral",
    },
    {
      key: "revisions",
      label: "Laporan perlu revisi",
      count: revisions,
      caption: revisions ? "Ada catatan dari peninjau" : "Tidak ada revisi",
      cta: "Perbaiki laporan",
      target: "laporan",
      tone: revisions ? "danger" : "neutral",
    },
    {
      key: "decision",
      label: "Laporan menunggu keputusan",
      count: awaitingDecision,
      caption: awaitingDecision ? "Menunggu Kepala Sekolah" : "Tidak ada antrean",
      cta: "Lihat laporan",
      target: "laporan",
      tone: awaitingDecision ? "warning" : "neutral",
    },
    {
      key: "failed",
      label: "Gagal terkirim ke Humanis",
      count: failed,
      caption: failed ? "Perlu dikirim ulang" : "Semua pengiriman aman",
      cta: "Periksa pengiriman",
      target: "laporan",
      tone: failed ? "danger" : "neutral",
    },
  ];
}

function letterRow(letter: Letter, meta?: RowMeta): WorkRow {
  const action =
    letter.status === "SUBMITTED" ? "Tinjau" : letter.status === "DRAFT" ? "Lanjutkan" : "Lihat";
  return {
    key: `surat-${letter.id}`,
    kind: "surat",
    title: letter.subject,
    party: `Kepada ${letter.recipient}`,
    statusLabel: letterStatusLabel[letter.status],
    tone: letterTone[letter.status],
    group:
      letter.status === "SUBMITTED" ? "attention" : letter.status === "DRAFT" ? "draft" : "done",
    syncLabel: null,
    syncTone: null,
    updatedAt: meta?.updatedAt ?? null,
    action,
    rank: letter.status === "SUBMITTED" ? 2 : letter.status === "DRAFT" ? 4 : 5,
  };
}

function reportRow(report: Report, meta?: RowMeta): WorkRow {
  const failed = report.syncStatus === "FAILED";
  const attention = failed || report.status === "SUBMITTED" || report.status === "REVISION";
  const action = failed
    ? "Periksa"
    : report.status === "REVISION"
      ? "Perbaiki"
      : report.status === "DRAFT"
        ? "Lanjutkan"
        : "Lihat";
  const rank = failed
    ? 0
    : report.status === "REVISION"
      ? 1
      : report.status === "SUBMITTED"
        ? 3
        : report.status === "DRAFT"
          ? 4
          : 5;
  const summary = `Versi ${report.version}, ${report.summary.verifiedLetters} surat terverifikasi`;
  return {
    key: `laporan-${report.id}`,
    kind: "laporan",
    title: meta?.label ?? `Laporan TU versi ${report.version}`,
    party: report.feedback ? `${summary}, catatan: ${report.feedback}` : summary,
    statusLabel: reportStatusLabel[report.status],
    tone: reportTone[report.status],
    group: attention ? "attention" : report.status === "DRAFT" ? "draft" : "done",
    syncLabel: report.status === "DRAFT" ? null : syncStatusLabel[report.syncStatus],
    syncTone: report.status === "DRAFT" ? null : syncTone[report.syncStatus],
    updatedAt: meta?.updatedAt ?? null,
    action,
    rank,
  };
}

export function buildRows(
  letters: Letter[],
  reports: Report[],
  meta: Record<string, RowMeta> = {},
): WorkRow[] {
  const rows = [
    ...letters.map(letter => letterRow(letter, meta[letter.id])),
    ...reports.map(report => reportRow(report, meta[report.id])),
  ];
  return rows.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    if (a.updatedAt !== b.updatedAt) {
      if (!a.updatedAt) return 1;
      if (!b.updatedAt) return -1;
      return a.updatedAt < b.updatedAt ? 1 : -1;
    }
    return a.title.localeCompare(b.title, "id");
  });
}

export function filterRows(
  rows: WorkRow[],
  filter: { tab: KindTab; group: GroupFilter; query: string },
): WorkRow[] {
  const q = filter.query.trim().toLowerCase();
  return rows.filter(row => {
    if (filter.tab !== "all" && row.kind !== filter.tab) return false;
    if (filter.group !== "all" && row.group !== filter.group) return false;
    if (!q) return true;
    const haystack = [row.title, row.party, row.statusLabel, row.syncLabel ?? ""]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function paginate<T>(items: T[], page: number, pageSize: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const start = (current - 1) * pageSize;
  return {
    page: current,
    pageCount,
    start: items.length ? start + 1 : 0,
    end: Math.min(items.length, start + pageSize),
    items: items.slice(start, start + pageSize),
  };
}

const monthDay = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Jakarta",
});
const dayTime = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

export function formatShortDate(iso: string): string {
  return monthDay.format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return dayTime.format(new Date(iso));
}

const DAY_MS = 24 * 60 * 60 * 1000;

function jakartaDayKey(iso: string): string {
  return new Date(new Date(iso).getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Ringkasan pembayaran untuk Beranda: menghitung pembayaran loket DITERIMA dan VERIFIED lama. */
export function buildFinanceOverview(
  chargeRows: { payments: { status: string }[] }[],
): { totalCharges: number; verifiedCount: number; pendingCount: number } | null {
  if (!chargeRows.length) return null;
  let verifiedCount = 0;
  let pendingCount = 0;
  for (const row of chargeRows) {
    for (const p of row.payments) {
      if (p.status === "DITERIMA" || p.status === "VERIFIED") {
        verifiedCount += 1;
      } else if (p.status === "PENDING") {
        pendingCount += 1;
      }
    }
  }
  return {
    totalCharges: chargeRows.length,
    verifiedCount,
    pendingCount,
  };
}

/* ------------------------------------------------------------------ */
/* Periode, tren, tindak lanjut, dan urutan tabel untuk Beranda        */
/* ------------------------------------------------------------------ */

export type Granularity = "harian" | "mingguan" | "bulanan";
export type TrendMetric = "pekerjaan" | "uang";
export type SortKey = "prioritas" | "pekerjaan" | "status" | "diperbarui";
export type SortDir = "asc" | "desc";
export type TimeScope = "semua" | "periode";

/** Titik pembayaran yang dibaca Beranda: tanpa identitas murid. */
export type PaymentPoint = { id: string; amount: number; status: string; paidAt: string };

/** Status sumber data: berhasil dibaca, gagal dibaca, atau memang tidak dibaca untuk peran ini. */
export type SourceStatus = "ok" | "error" | "none";

export type Bucket = { key: string; label: string; longLabel: string };

export const granularityLabel: Record<Granularity, string> = {
  harian: "Harian",
  mingguan: "Mingguan",
  bulanan: "Bulanan",
};

export const periodNames: Record<Granularity, { current: string; previous: string }> = {
  harian: { current: "Hari ini", previous: "kemarin" },
  mingguan: { current: "Minggu ini", previous: "minggu lalu" },
  bulanan: { current: "Bulan ini", previous: "bulan lalu" },
};

const BUCKET_COUNT: Record<Granularity, number> = { harian: 14, mingguan: 8, bulanan: 6 };
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const BULAN_PANJANG = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

/** Kunci hari kalender WIB (YYYY-MM-DD). */
export function wibDay(iso: string): string {
  return jakartaDayKey(iso);
}

function dayToUtc(day: string): number {
  return Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
}

function utcToDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Kunci periode WIB: hari (YYYY-MM-DD), minggu mulai Senin (W:YYYY-MM-DD), atau bulan (YYYY-MM). */
export function bucketKey(iso: string, g: Granularity): string {
  const day = wibDay(iso);
  if (g === "harian") return day;
  if (g === "bulanan") return day.slice(0, 7);
  const ms = dayToUtc(day);
  const weekday = (new Date(ms).getUTCDay() + 6) % 7; // Senin = 0
  return `W:${utcToDay(ms - weekday * DAY_MS)}`;
}

function shortDay(day: string): string {
  return `${Number(day.slice(8, 10))} ${BULAN[Number(day.slice(5, 7)) - 1]}`;
}

/** Daftar periode berurutan dari yang terlama sampai periode berjalan. */
export function buildBuckets(nowIso: string, g: Granularity): Bucket[] {
  const count = BUCKET_COUNT[g];
  const current = bucketKey(nowIso, g);
  const out: Bucket[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    if (g === "bulanan") {
      const y = Number(current.slice(0, 4));
      const m = Number(current.slice(5, 7)) - 1 - i;
      const date = new Date(Date.UTC(y, m, 1));
      const key = date.toISOString().slice(0, 7);
      const mi = date.getUTCMonth();
      out.push({ key, label: BULAN[mi], longLabel: `${BULAN_PANJANG[mi]} ${date.getUTCFullYear()}` });
    } else {
      const base = g === "harian" ? current : current.slice(2);
      const step = g === "harian" ? DAY_MS : 7 * DAY_MS;
      const day = utcToDay(dayToUtc(base) - i * step);
      out.push(
        g === "harian"
          ? { key: day, label: shortDay(day), longLabel: shortDay(day) }
          : { key: `W:${day}`, label: shortDay(day), longLabel: `Minggu mulai ${shortDay(day)}` },
      );
    }
  }
  return out;
}

export type TrendPoint = Bucket & { value: number };

/** Hitung jumlah (atau total nilai) per periode. Hanya tanggal yang tercatat yang dihitung. */
export function trendSeries(
  items: { at: string; value?: number }[],
  nowIso: string,
  g: Granularity,
): TrendPoint[] {
  const buckets = buildBuckets(nowIso, g);
  const sums = new Map<string, number>(buckets.map(b => [b.key, 0]));
  for (const item of items) {
    const key = bucketKey(item.at, g);
    if (sums.has(key)) sums.set(key, (sums.get(key) ?? 0) + (item.value ?? 1));
  }
  return buckets.map(b => ({ ...b, value: sums.get(b.key) ?? 0 }));
}

export type PeriodCompare = {
  current: number;
  previous: number;
  /** Selisih hanya diisi bila kedua periode punya data. */
  delta: number | null;
};

export function comparePeriods(series: TrendPoint[]): PeriodCompare {
  const current = series.at(-1)?.value ?? 0;
  const previous = series.at(-2)?.value ?? 0;
  return { current, previous, delta: current > 0 && previous > 0 ? current - previous : null };
}

export function isReceived(status: string): boolean {
  return status === "DITERIMA" || status === "VERIFIED";
}

/** Uang masuk per periode menurut tanggal bayar, hanya pembayaran diterima. */
export function cashSeries(payments: PaymentPoint[], nowIso: string, g: Granularity): TrendPoint[] {
  return trendSeries(
    payments.filter(p => isReceived(p.status)).map(p => ({ at: p.paidAt, value: p.amount })),
    nowIso,
    g,
  );
}

/** Pekerjaan (surat dan laporan) per periode menurut perubahan terakhir. */
export function workSeries(rows: WorkRow[], nowIso: string, g: Granularity): TrendPoint[] {
  return trendSeries(
    rows.filter(r => r.updatedAt).map(r => ({ at: r.updatedAt as string })),
    nowIso,
    g,
  );
}

export function inCurrentPeriod(iso: string | null, nowIso: string, g: Granularity): boolean {
  return Boolean(iso) && bucketKey(iso as string, g) === bucketKey(nowIso, g);
}

export type FollowUp = {
  key: string;
  kind: RowKind | "pembayaran";
  title: string;
  detail: string;
  statusLabel: string;
  tone: Tone;
  since: string | null;
  waitingDays: number | null;
  action: string;
  rank: number;
};

/** Selisih hari kalender WIB antara tanggal dan hari ini. */
export function daysSince(iso: string, nowIso: string): number {
  return Math.max(0, Math.round((dayToUtc(wibDay(nowIso)) - dayToUtc(wibDay(iso))) / DAY_MS));
}

/**
 * Antrean tindak lanjut: baris yang statusnya memang perlu diproses (lihat buildRows)
 * ditambah pembayaran berstatus PENDING. Urut dari prioritas lalu yang paling lama menunggu.
 * Kontrak bisnis belum menetapkan tenggat, jadi lama menunggu ditampilkan apa adanya tanpa label terlambat.
 */
export function followUps(rows: WorkRow[], payments: PaymentPoint[], nowIso: string): FollowUp[] {
  const fromRows: FollowUp[] = rows
    .filter(r => r.group === "attention")
    .map(r => ({
      key: r.key,
      kind: r.kind,
      title: r.title,
      detail: r.syncLabel && r.syncTone === "danger" ? r.syncLabel : r.statusLabel,
      statusLabel: r.statusLabel,
      tone: r.syncTone === "danger" ? "danger" : r.tone,
      since: r.updatedAt,
      waitingDays: r.updatedAt ? daysSince(r.updatedAt, nowIso) : null,
      action: r.action,
      rank: r.rank,
    }));
  const fromPayments: FollowUp[] = payments
    .filter(p => p.status === "PENDING")
    .map(p => ({
      key: `pembayaran-${p.id}`,
      kind: "pembayaran" as const,
      title: "Pembayaran menunggu cek",
      detail: `Nominal Rp${new Intl.NumberFormat("id-ID").format(p.amount)}`,
      statusLabel: "Menunggu cek",
      tone: "warning" as const,
      since: p.paidAt,
      waitingDays: daysSince(p.paidAt, nowIso),
      action: "Cek pembayaran",
      rank: 2,
    }));
  return [...fromRows, ...fromPayments].sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    if (a.since !== b.since) {
      if (!a.since) return 1;
      if (!b.since) return -1;
      return a.since < b.since ? -1 : 1;
    }
    return a.title.localeCompare(b.title, "id");
  });
}

export function waitingLabel(days: number | null): string {
  if (days === null) return "Tanggal belum tercatat";
  if (days === 0) return "Sejak hari ini";
  if (days === 1) return "Menunggu 1 hari";
  return `Menunggu ${days} hari`;
}

/** Urutan tabel. Prioritas memakai urutan bawaan buildRows. Baris tanpa tanggal selalu di bawah. */
export function sortRows(rows: WorkRow[], key: SortKey, dir: SortDir): WorkRow[] {
  if (key === "prioritas") return rows;
  const factor = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (key === "diperbarui") {
      if (a.updatedAt === b.updatedAt) return a.rank - b.rank;
      if (!a.updatedAt) return 1;
      if (!b.updatedAt) return -1;
      return (a.updatedAt < b.updatedAt ? -1 : 1) * factor;
    }
    if (key === "status") {
      return (a.rank - b.rank || a.title.localeCompare(b.title, "id")) * factor;
    }
    return a.title.localeCompare(b.title, "id") * factor;
  });
}
