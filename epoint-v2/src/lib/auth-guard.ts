import { redirect } from "next/navigation";
import { readOidcConfig } from "./oidc";
import { hasPermission, type EpointPermission } from "./rbac";
import { getSession, type EpointSession } from "./session";

/**
 * Guard halaman server untuk mendukung akses URL langsung (direct URL access):
 * - Belum login + OIDC aktif -> langsung redirect ke alur Humanis SSO.
 * - Belum login + OIDC belum aktif -> arahkan ke /masuk (informasi konfigurasi).
 * - Sudah login tetapi tanpa izin -> lempar atau tampilkan state 403.
 */
export async function requirePageSession(
  returnTo: string,
  permission: EpointPermission = "epoint.read",
): Promise<EpointSession> {
  const session = await getSession();
  if (!session) {
    const oidc = readOidcConfig();
    if (oidc) {
      redirect(`/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`);
    }
    redirect(`/masuk?returnTo=${encodeURIComponent(returnTo)}`);
  }

  if (!hasPermission(session.role, permission)) {
    redirect("/?denied=1");
  }

  return session;
}
