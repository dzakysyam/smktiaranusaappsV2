export type RiasecRole = "KEPALA_SEKOLAH" | "ADMIN_IT" | "BK" | "SISWA";

export type RiasecPermission =
  | "assessment:submit"
  | "assessment:read_own"
  | "bk:dashboard"
  | "bk:detail"
  | "bk:master"
  | "bk:export";

const ROLE_PERMISSIONS: Record<RiasecRole, readonly RiasecPermission[]> = {
  SISWA: ["assessment:submit", "assessment:read_own"],
  BK: ["assessment:submit", "assessment:read_own", "bk:dashboard", "bk:detail", "bk:master", "bk:export"],
  KEPALA_SEKOLAH: ["bk:dashboard", "bk:detail", "bk:master", "bk:export"],
  ADMIN_IT: ["assessment:submit", "assessment:read_own", "bk:dashboard", "bk:detail", "bk:master", "bk:export"],
};

export function hasPermission(role: RiasecRole, permission: RiasecPermission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function isBkStaff(role: RiasecRole): boolean {
  return role === "BK" || role === "KEPALA_SEKOLAH" || role === "ADMIN_IT";
}

export function roleLabel(role: RiasecRole): string {
  switch (role) {
    case "KEPALA_SEKOLAH":
      return "Kepala Sekolah";
    case "ADMIN_IT":
      return "Admin IT";
    case "BK":
      return "Guru BK";
    case "SISWA":
      return "Siswa";
  }
}

export function mapOidcRolesToRiasecRole(roles: unknown): RiasecRole | null {
  if (!Array.isArray(roles)) return null;
  const normalized = new Set(
    roles
      .filter((r): r is string => typeof r === "string")
      .map((r) => r.trim().toUpperCase()),
  );
  if (normalized.has("ADMIN_IT")) return "ADMIN_IT";
  if (normalized.has("KEPALA_SEKOLAH") || normalized.has("PRINCIPAL")) return "KEPALA_SEKOLAH";
  if (normalized.has("BK")) return "BK";
  if (normalized.has("SISWA")) return "SISWA";
  return null;
}
