import { isTuHeadRole, type Role } from "./workflow";

/**
 * Pemetaan role pusat Humanis ke role SENTRA, dievaluasi hanya di server.
 *
 * - Klaim turunan dari IdP (tu_staff, tu_head, tu_verifier, principal) TIDAK dipercaya.
 *   SENTRA hanya membaca role kanonis pusat.
 * - tu_head (Kepala TU) tidak pernah diberikan otomatis. Role ini hanya muncul bila
 *   NIP akun memiliki penugasan aktif di tabel penugasan SENTRA (termasuk duty lama tu_verifier).
 * - Role pusat lain (GURU, BK, SISWA, dan yang tidak dikenal) ditolak.
 */
export type CentralRoleTarget = "tu_staff" | "principal" | "admin";

export const CENTRAL_ROLE_MAP: Readonly<Record<string, CentralRoleTarget>> = {
  TATA_USAHA: "tu_staff",
  KEPALA_SEKOLAH: "principal",
  ADMIN: "admin",
};

/** Urutan prioritas bila satu akun memiliki beberapa role pusat. */
const PRIORITY: readonly CentralRoleTarget[] = ["tu_staff", "principal", "admin"];

/** Nama tugas penugasan yang mengubah tu_staff menjadi tu_head (tetap kompatibel dengan tu_verifier lama). */
export const HEAD_DUTY = "tu_head";
export const LEGACY_VERIFIER_DUTY = "tu_verifier";
export const VERIFIER_DUTY = HEAD_DUTY;
export const HEAD_DUTIES: readonly string[] = [HEAD_DUTY, LEGACY_VERIFIER_DUTY];

export function isTuHead(role: Role): boolean {
  return isTuHeadRole(role);
}

export function mapCentralRoles(roles: unknown): CentralRoleTarget | null {
  if (!Array.isArray(roles)) return null;
  const mapped = new Set(
    roles
      .filter((r): r is string => typeof r === "string")
      .map((r) => CENTRAL_ROLE_MAP[r.trim().toUpperCase()])
      .filter((r): r is CentralRoleTarget => Boolean(r)),
  );
  return PRIORITY.find((r) => mapped.has(r)) ?? null;
}

/** Role akhir setelah mempertimbangkan penugasan Kepala TU di SENTRA. */
export function resolveSentraRole(
  roles: unknown,
  hasHeadAssignment: boolean,
): Role | null {
  const base = mapCentralRoles(roles);
  if (base === "tu_staff" && hasHeadAssignment) return "tu_head";
  return base;
}

export const ROLE_LABEL: Readonly<Record<Role, string>> = {
  tu_staff: "Staff TU",
  tu_head: "Kepala TU",
  tu_verifier: "Kepala TU",
  principal: "Kepala Sekolah",
  admin: "Admin (data master)",
};
