export type EpointRole = "KEPALA_SEKOLAH" | "ADMIN_IT" | "BK" | "GURU";

export type EpointPermission =
  | "epoint.read"
  | "epoint.student.read"
  | "epoint.student.manage"
  | "epoint.student.import"
  | "epoint.points.create"
  | "epoint.points.delete"
  | "epoint.reports.read"
  | "epoint.reports.export"
  | "epoint.settings.manage";

const SUPER_ADMIN_PERMISSIONS = new Set<EpointPermission>([
  "epoint.read",
  "epoint.student.read",
  "epoint.student.manage",
  "epoint.student.import",
  "epoint.points.create",
  "epoint.points.delete",
  "epoint.reports.read",
  "epoint.reports.export",
  "epoint.settings.manage",
]);

const ROLE_PERMISSIONS: Record<EpointRole, ReadonlySet<EpointPermission>> = {
  KEPALA_SEKOLAH: SUPER_ADMIN_PERMISSIONS,
  GURU: new Set<EpointPermission>([
    "epoint.read",
    "epoint.student.read",
    "epoint.points.create",
    "epoint.reports.read",
  ]),
  BK: new Set<EpointPermission>([
    "epoint.read",
    "epoint.student.read",
    "epoint.points.create",
    "epoint.points.delete",
    "epoint.reports.read",
    "epoint.reports.export",
  ]),
  ADMIN_IT: SUPER_ADMIN_PERMISSIONS,
};

/**
 * Memetakan klaim role dari OIDC Humanis Insight ke role E-Point.
 * TATA_USAHA, SISWA, dan role tak dikenal secara eksplisit ditolak (null).
 */
export function mapOidcRolesToEpointRole(roles: unknown): EpointRole | null {
  if (!Array.isArray(roles)) return null;
  const normalized = new Set(
    roles
      .filter((r): r is string => typeof r === "string")
      .map((r) => r.trim().toUpperCase()),
  );

  if (normalized.has("ADMIN_IT")) return "ADMIN_IT";
  if (normalized.has("KEPALA_SEKOLAH") || normalized.has("PRINCIPAL")) {
    return "KEPALA_SEKOLAH";
  }
  if (normalized.has("BK") || normalized.has("GURU_BK")) return "BK";
  if (normalized.has("GURU") || normalized.has("WALI_KELAS")) return "GURU";
  return null;
}

export function hasPermission(role: EpointRole, permission: EpointPermission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export function formatEpointRoleLabel(role: EpointRole): string {
  switch (role) {
    case "KEPALA_SEKOLAH":
      return "Kepala Sekolah";
    case "ADMIN_IT":
      return "Admin IT";
    case "BK":
      return "Guru BK";
    case "GURU":
      return "Guru";
  }
}
