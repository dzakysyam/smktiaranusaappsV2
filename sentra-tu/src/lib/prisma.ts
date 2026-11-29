import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  __sentraPrisma?: PrismaClient;
};

export const prisma: PrismaClient =
  globalForPrisma.__sentraPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__sentraPrisma = prisma;
}
