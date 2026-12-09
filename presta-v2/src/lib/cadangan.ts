/**
 * Pencadangan basis data PRESTA dengan pg_dump (format custom terkompresi, dipulihkan dengan pg_restore).
 * Fungsi murni di sini diuji; eksekusi ada di scripts/cadangan.ts.
 */
export type ArgPgDump = { args: string[]; env: Record<string, string>; skema: string | null };

/** Ubah DATABASE_URL Prisma menjadi argumen pg_dump. Sandi lewat PGPASSWORD, bukan argumen (tidak tampil di daftar proses). */
export function argumenPgDump(databaseUrl: string, berkas: string): ArgPgDump {
  let u: URL;
  try {
    u = new URL(databaseUrl);
  } catch {
    throw new Error("DATABASE_URL tidak valid.");
  }
  if (u.protocol !== "postgresql:" && u.protocol !== "postgres:") throw new Error("DATABASE_URL harus PostgreSQL.");
  const db = decodeURIComponent(u.pathname.replace(/^\//, ""));
  if (!db) throw new Error("Nama basis data tidak ada di DATABASE_URL.");
  const skema = u.searchParams.get("schema");
  const args = ["--format=custom", "--no-owner", "--no-privileges", `--file=${berkas}`, "-h", u.hostname || "127.0.0.1", "-p", u.port || "5432"];
  if (u.username) args.push("-U", decodeURIComponent(u.username));
  if (skema) args.push(`--schema=${skema}`);
  args.push(db);
  const env: Record<string, string> = {};
  if (u.password) env.PGPASSWORD = decodeURIComponent(u.password);
  const ssl = u.searchParams.get("sslmode");
  if (ssl) env.PGSSLMODE = ssl;
  return { args, env, skema };
}

export const POLA_BERKAS = /^presta-(\d{8})-(\d{4})\.dump$/;

export function namaBerkas(now: Date): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(now);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
  return `presta-${g("year")}${g("month")}${g("day")}-${g("hour").replace("24", "00")}${g("minute")}.dump`;
}

/** Berkas cadangan yang lebih tua dari `simpanHari` (selalu menyisakan minimal 3 terbaru). */
export function pilihUntukDihapus(berkas: readonly { nama: string; diubah: Date }[], now: Date, simpanHari: number): string[] {
  const cocok = berkas.filter((b) => POLA_BERKAS.test(b.nama)).sort((a, b) => b.diubah.getTime() - a.diubah.getTime());
  const batas = now.getTime() - simpanHari * 86_400_000;
  return cocok.slice(3).filter((b) => b.diubah.getTime() < batas).map((b) => b.nama);
}
