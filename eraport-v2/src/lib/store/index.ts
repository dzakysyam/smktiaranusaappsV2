import type { ErapStore } from "./types";
import { MemoryStore } from "./memory";
import { buatDataUjiLokal } from "./demo-lokal";

declare global {
  // eslint-disable-next-line no-var
  var __erapStore: ErapStore | undefined;
}

export class StoreBelumSiap extends Error {
  constructor() {
    super("Database eRapor belum dikonfigurasi (DATABASE_URL kosong).");
  }
}

/** Untuk uji: pasang store tertentu. */
export function pasangStore(store: ErapStore | undefined) {
  globalThis.__erapStore = store;
}

export async function ambilStore(): Promise<ErapStore> {
  if (globalThis.__erapStore) return globalThis.__erapStore;
  if (process.env.DATABASE_URL?.trim()) {
    const [{ PrismaClient }, { PrismaStore }] = await Promise.all([import("@prisma/client"), import("./prisma-store")]);
    globalThis.__erapStore = new PrismaStore(new PrismaClient());
    return globalThis.__erapStore;
  }
  if (process.env.NODE_ENV === "production" && process.env.ERAPORT_PREVIEW_STORE !== "memory") throw new StoreBelumSiap();
  // Mode data uji lokal: hanya boleh aktif di non-produksi bila ERAPORT_LOCAL_DEMO=1.
  if (process.env.NODE_ENV !== "production" && process.env.ERAPORT_LOCAL_DEMO === "1") {
    globalThis.__erapStore = new MemoryStore(buatDataUjiLokal());
    return globalThis.__erapStore;
  }
  // Pengembangan tanpa DB: store kosong (tanpa data contoh), semua halaman tampil kondisi kosong.
  globalThis.__erapStore = new MemoryStore({});
  return globalThis.__erapStore;
}
