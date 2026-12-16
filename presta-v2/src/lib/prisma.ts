import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { prestaPrisma?: PrismaClient };

function serverlessDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw || !process.env.VERCEL) return raw;
  try {
    const u = new URL(raw);
    if (u.hostname.endsWith(".pooler.supabase.com")) {
      if (!u.port || u.port === "5432") u.port = "6543";
      u.searchParams.set("pgbouncer", "true");
    }
    if (!u.searchParams.has("connection_limit")) u.searchParams.set("connection_limit", "1");
    if (!u.searchParams.has("pool_timeout")) u.searchParams.set("pool_timeout", "15");
    return u.toString();
  } catch {
    return raw;
  }
}

/** Satu klien Prisma per proses dengan connection_limit=1 pada lingkungan serverless Vercel. */
export const prisma =
  g.prestaPrisma ??
  new PrismaClient({ datasourceUrl: serverlessDatabaseUrl() });

g.prestaPrisma = prisma;
