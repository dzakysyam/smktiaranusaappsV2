/** Penjaga halaman (server): tanpa sesi -> ke SSO Humanis; peran belum dibuka -> halaman ditolak (tanpa loop). */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { peranBolehMasuk } from "@/domain/akses";
import { cr003Disetujui } from "./api";
import { parseSessionCookieValue, SESSION_COOKIE_NAME, type SesiEraport } from "./session";

export async function wajibMasuk(path: string): Promise<{ sesi: SesiEraport } | { ditolak: true; sesi: SesiEraport }> {
  const store = await cookies();
  const sesi = parseSessionCookieValue(store.get(SESSION_COOKIE_NAME)?.value);
  if (!sesi) redirect(`/api/auth/login?returnTo=${encodeURIComponent(path)}`);
  if (!peranBolehMasuk(sesi.peran, cr003Disetujui())) return { ditolak: true, sesi };
  return { sesi };
}
