import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { prestaPrisma?: PrismaClient };

/** Satu klien Prisma per proses. Batasi koneksi lewat ?connection_limit= di DATABASE_URL. */
export const prisma = g.prestaPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") g.prestaPrisma = prisma;
