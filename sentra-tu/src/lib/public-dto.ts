import type { Actor, Letter, LetterAudit, Report, Role, Summary } from "./workflow";

/**
 * Bentuk data yang boleh dikirim ke browser.
 *
 * Aturan: NIP mentah, subjek OIDC, dan ID audit pelaku tetap di server. Browser hanya menerima
 * data yang dipakai UI, misalnya penanda `isMine` untuk menampilkan tombol aksi milik sendiri.
 * Otorisasi aksi tetap diperiksa ulang di server pada setiap mutasi.
 */

export type ClientActor = { role: Role; displayName?: string };

export function toClientActor(actor: Actor): ClientActor {
  const name = actor.displayName?.trim();
  return name ? { role: actor.role, displayName: name } : { role: actor.role };
}

export type PublicLetter = Omit<Letter, "authorId"> & { isMine?: boolean };
export type PublicReport = Omit<Report, "authorId"> & { isMine?: boolean };

export function toPublicLetter(letter: Letter, actor: Actor): PublicLetter {
  return {
    id: letter.id,
    subject: letter.subject,
    recipient: letter.recipient,
    status: letter.status,
    isMine: letter.authorId === actor.subject,
  };
}

export function toPublicReport(report: Report, actor: Actor): PublicReport {
  return {
    id: report.id,
    version: report.version,
    status: report.status,
    syncStatus: report.syncStatus,
    summary: report.summary,
    ...(report.feedback ? { feedback: report.feedback } : {}),
    isMine: report.authorId === actor.subject,
  };
}

const ROLE_DISPLAY: Readonly<Record<Role, string>> = {
  tu_staff: "Staff TU",
  tu_head: "Kepala TU",
  tu_verifier: "Kepala TU",
  principal: "Kepala Sekolah",
  admin: "Admin data master",
};

export const LETTER_ACTION_LABEL: Readonly<Record<string, string>> = {
  CREATE: "Draf dibuat",
  SUBMIT: "Diajukan",
  VERIFY: "Diverifikasi",
};

export const NAME_UNAVAILABLE = "Nama tidak tersedia";

export type LetterTimelineEntry = {
  action: string;
  label: string;
  actorLabel: string;
  at: string;
};

/** Label pelaku yang aman ditampilkan: nama dan peran yang tercatat, tanpa NIP. */
export function actorDisplayLabel(name: string | null | undefined, role: Role | null | undefined): string {
  const cleanName = name?.trim();
  const roleLabel = role ? ROLE_DISPLAY[role] : undefined;
  if (cleanName && roleLabel) return `${cleanName} (${roleLabel})`;
  if (cleanName) return cleanName;
  if (roleLabel) return roleLabel;
  return NAME_UNAVAILABLE;
}

export function toLetterTimeline(events: readonly LetterAudit[]): LetterTimelineEntry[] {
  return [...events]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map(event => ({
      action: event.action,
      label: LETTER_ACTION_LABEL[event.action] ?? "Tindakan tercatat",
      actorLabel: actorDisplayLabel(event.actorName, event.actorRole ?? null),
      at: new Date(event.createdAt).toISOString(),
    }));
}

export const REPORT_STATUS_LABEL: Readonly<Record<Report["status"], string>> = {
  DRAFT: "Draf",
  SUBMITTED: "Menunggu keputusan Kepala Sekolah",
  REVISION: "Perlu revisi",
  APPROVED: "Disetujui",
};

export type ReportVersionEntry = {
  version: number;
  status: Report["status"];
  statusLabel: string;
  feedback: string | null;
  summary: Summary;
  at: string | null;
};

/** Riwayat versi laporan, versi terbaru di atas. */
export function toReportVersionHistory(versions: readonly Report[]): ReportVersionEntry[] {
  return [...versions]
    .sort((a, b) => b.version - a.version)
    .map(v => ({
      version: v.version,
      status: v.status,
      statusLabel: REPORT_STATUS_LABEL[v.status] ?? v.status,
      feedback: v.feedback?.trim() ? v.feedback.trim() : null,
      summary: v.summary,
      at: v.createdAt ? new Date(v.createdAt).toISOString() : null,
    }));
}

/** Data murid untuk browser: tanpa jejak pembuat/pengubah (NIP) dan penanda hapus internal. */
export function toPublicStudent<
  T extends { createdBy?: unknown; updatedBy?: unknown; deletedAt?: unknown },
>(student: T): Omit<T, "createdBy" | "updatedBy" | "deletedAt"> {
  const { createdBy, updatedBy, deletedAt, ...rest } = student;
  void createdBy;
  void updatedBy;
  void deletedAt;
  return rest;
}

/** Pembayaran untuk browser: pelaku diganti penanda milik sendiri, path berkas diganti penanda ada bukti. */
export function toPublicPayment<
  T extends {
    recordedBy?: string | null;
    verifiedBy?: string | null;
    voidedBy?: string | null;
    buktiPath?: string | null;
  },
>(
  payment: T,
  actor: Actor,
): Omit<T, "recordedBy" | "verifiedBy" | "voidedBy" | "buktiPath"> & {
  recordedByMe: boolean;
  hasProof: boolean;
} {
  const { recordedBy, verifiedBy, voidedBy, buktiPath, ...rest } = payment;
  void verifiedBy;
  void voidedBy;
  return { ...rest, recordedByMe: recordedBy === actor.subject, hasProof: Boolean(buktiPath) };
}
