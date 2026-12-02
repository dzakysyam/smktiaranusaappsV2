import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { parseSession } from "./auth";
import { WORKSPACE_ROLES } from "./request";
import type { Actor } from "./workflow";

async function currentActor(): Promise<Actor | null> {
  return parseSession((await cookies()).get("tu_session")?.value);
}

/**
 * Guard halaman ruang kerja TU (surat, laporan, keuangan).
 * Tanpa sesi: ke /masuk dengan returnTo. Admin: ke /master karena hanya berwenang atas data master.
 */
export async function requireWorkspaceActor(returnTo: string): Promise<Actor> {
  const actor = await currentActor();
  if (!actor) redirect(`/masuk?returnTo=${encodeURIComponent(returnTo)}`);
  if (!WORKSPACE_ROLES.includes(actor.role)) redirect("/master");
  return actor;
}

/** Guard halaman data master. Admin mengelola; petugas TU dan Kepala Sekolah hanya membaca. */
export async function requireMasterDataActor(): Promise<Actor> {
  const actor = await currentActor();
  if (!actor) redirect("/masuk?returnTo=%2Fmaster");
  return actor;
}
