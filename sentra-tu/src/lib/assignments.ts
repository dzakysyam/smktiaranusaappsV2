import { prisma } from "./prisma";
import { HEAD_DUTY, LEGACY_VERIFIER_DUTY } from "./roles";
import { DomainError } from "./workflow";

const NIP_PATTERN = /^[0-9]{8,24}$/;

export type StaffAssignmentRecord = {
  id: string;
  subjectNip: string;
  duty: string;
  active: boolean;
  assignedBy: string;
  note: string | null;
  createdAt: Date;
  revokedAt: Date | null;
};

/**
 * True bila NIP memiliki penugasan Kepala TU (tu_head atau tugas lama tu_verifier)
 * yang aktif di SENTRA. Gagal tertutup jika DB tidak tersedia atau NIP tidak valid.
 */
export async function hasActiveVerifierAssignment(nip: unknown): Promise<boolean> {
  if (typeof nip !== "string" || !NIP_PATTERN.test(nip)) return false;
  try {
    const rows = await prisma.$queryRaw<{ ok: boolean }[]>`
      SELECT true AS ok FROM "StaffAssignment"
      WHERE "subjectNip" = ${nip}
        AND "duty" IN (${HEAD_DUTY}, ${LEGACY_VERIFIER_DUTY})
        AND "active" = true AND "revokedAt" IS NULL
      LIMIT 1`;
    return rows.length === 1;
  } catch {
    return false;
  }
}

/** Daftar penugasan tugas internal SENTRA untuk tampilan data master (hanya baca di server). */
export async function listStaffAssignments(): Promise<StaffAssignmentRecord[]> {
  try {
    return await prisma.$queryRaw<StaffAssignmentRecord[]>`
      SELECT "id", "subjectNip", "duty", "active", "assignedBy", "note", "createdAt", "revokedAt"
      FROM "StaffAssignment"
      ORDER BY "createdAt" DESC
      LIMIT 100`;
  } catch {
    return [];
  }
}

/** Tetapkan atau aktifkan kembali penugasan Kepala TU (tu_head) untuk NIP pegawai. */
export async function assignHeadAssignment(input: {
  subjectNip: string;
  assignedBy: string;
  note?: string;
}): Promise<StaffAssignmentRecord> {
  const nip = input.subjectNip.trim();
  if (!NIP_PATTERN.test(nip)) {
    throw new DomainError(400, "NIP pegawai harus berupa 8 sampai 24 digit angka");
  }
  const cleanNote = input.note?.trim() ? input.note.trim().slice(0, 200) : null;
  const row = await prisma.staffAssignment.upsert({
    where: { subjectNip_duty: { subjectNip: nip, duty: HEAD_DUTY } },
    create: {
      subjectNip: nip,
      duty: HEAD_DUTY,
      active: true,
      assignedBy: input.assignedBy,
      note: cleanNote,
    },
    update: {
      active: true,
      assignedBy: input.assignedBy,
      note: cleanNote,
      revokedAt: null,
    },
  });
  await prisma.financeAudit.create({
    data: {
      targetId: row.id,
      action: "STAFF_ASSIGNED_TU_HEAD",
      actorId: input.assignedBy,
    },
  });
  return row;
}

/** Nonaktifkan penugasan Kepala TU / verifikator berdasarkan ID. */
export async function revokeHeadAssignment(id: string, actorSubject: string): Promise<StaffAssignmentRecord> {
  const existing = await prisma.staffAssignment.findUnique({ where: { id } });
  if (!existing) throw new DomainError(404, "Penugasan tidak ditemukan");
  const updated = await prisma.staffAssignment.update({
    where: { id },
    data: { active: false, revokedAt: new Date() },
  });
  await prisma.financeAudit.create({
    data: {
      targetId: updated.id,
      action: "STAFF_REVOKED_TU_HEAD",
      actorId: actorSubject,
    },
  });
  return updated;
}
