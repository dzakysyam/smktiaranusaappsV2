import { Pool } from "pg";

const globalForPg = globalThis as unknown as { riasecPgPool?: Pool | null };

function normalizePgUrl(rawUrl: string): string {
  if (!process.env.VERCEL) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.endsWith(".pooler.supabase.com") && (parsed.port === "" || parsed.port === "5432")) {
      parsed.port = "6543";
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export function getPgPool(): Pool | null {
  if (globalForPg.riasecPgPool !== undefined) {
    return globalForPg.riasecPgPool;
  }
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) {
    globalForPg.riasecPgPool = null;
    return null;
  }
  const connectionString = normalizePgUrl(raw);
  const needsSsl =
    connectionString.includes(".supabase.com") ||
    connectionString.includes("sslmode=require") ||
    Boolean(process.env.VERCEL);

  const pool = new Pool({
    connectionString,
    max: process.env.VERCEL ? 2 : 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });
  globalForPg.riasecPgPool = pool;
  return pool;
}
