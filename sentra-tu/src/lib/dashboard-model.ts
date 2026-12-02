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

/** Jumlah pembaruan per hari untuk tujuh hari berakhir pada tanggal pembaruan terbaru. Hanya dihitung dari baris yang bertanggal. */
export function dailyUpdates(rows: WorkRow[], days = 7) {
  const dated = rows.filter(r => r.updatedAt).map(r => jakartaDayKey(r.updatedAt as string));
  if (!dated.length) return null;
  const latest = dated.reduce((a, b) => (a > b ? a : b));
  const end = new Date(`${latest}T00:00:00Z`).getTime();
  const points = Array.from({ length: days }, (_, index) => {
    const dayStart = end - (days - 1 - index) * DAY_MS;
    const key = new Date(dayStart).toISOString().slice(0, 10);
    return {
      key,
      label: monthDay.format(new Date(`${key}T12:00:00+07:00`)),
      value: dated.filter(d => d === key).length,
    };
  });
  return { points, endLabel: points[points.length - 1].label, total: points.reduce((s, p) => s + p.value, 0) };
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
