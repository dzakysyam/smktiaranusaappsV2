import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  __sentraPrisma?: PrismaClient;
};

function serverlessDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw || !process.env.VERCEL) return raw;
  try {
    const u = new URL(raw);
    if (!u.searchParams.has("connection_limit")) u.searchParams.set("connection_limit", "1");
    if (!u.searchParams.has("pool_timeout")) u.searchParams.set("pool_timeout", "10");
    return u.toString();
  } catch {
    return raw;
  }
}

export const prisma: PrismaClient =
  globalForPrisma.__sentraPrisma ??
  new PrismaClient({ datasourceUrl: serverlessDatabaseUrl() });

globalForPrisma.__sentraPrisma = prisma;
