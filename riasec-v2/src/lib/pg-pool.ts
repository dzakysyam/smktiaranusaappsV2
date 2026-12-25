import { Pool } from "pg";

const globalForPg = globalThis as unknown as { riasecPgPool?: Pool | null };

function normalizePgUrl(rawUrl: string): { connectionString: string; needsSsl: boolean } {
  let needsSsl =
    rawUrl.includes(".supabase.com") ||
    rawUrl.includes("sslmode=require") ||
    Boolean(process.env.VERCEL);
  try {
    const parsed = new URL(rawUrl);
    if (
      process.env.VERCEL &&
      parsed.hostname.endsWith(".pooler.supabase.com") &&
      (parsed.port === "" || parsed.port === "5432")
    ) {
      parsed.port = "6543";
    }
    if (needsSsl) {
      parsed.searchParams.delete("sslmode");
    }
    return { connectionString: parsed.toString(), needsSsl };
  } catch {
    return { connectionString: rawUrl, needsSsl };
  }
}

export function getPgPool(): Pool | null {
  if (globalForPg.riasecPgPool !== undefined) {
    return globalForPg.riasecPgPool;
  }
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("DATABASE_URL RIASEC belum dikonfigurasi.");
    }
    globalForPg.riasecPgPool = null;
    return null;
  }
  const { connectionString, needsSsl } = normalizePgUrl(raw);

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
