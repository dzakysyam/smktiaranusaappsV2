import { buatStoreMemori } from "./memory";
import type { PrestaStore } from "./types";

const g = globalThis as unknown as { prestaStore?: PrestaStore };

/**
 * Penyimpanan aktif. Produksi wajib PostgreSQL (DATABASE_URL); tanpa itu server menolak jalan.
 * Saat development tanpa database, dipakai penyimpanan memori kosong (tanpa data contoh).
 */
export async function ambilStore(): Promise<PrestaStore> {
  if (g.prestaStore) return g.prestaStore;
  if (process.env.DATABASE_URL) {
    const [{ prisma }, { buatStorePrisma }] = await Promise.all([import("../prisma"), import("./prisma-store")]);
    g.prestaStore = buatStorePrisma(prisma);
  } else {
    if (process.env.NODE_ENV === "production") {
      throw new Error("DATABASE_URL wajib diisi di produksi.");
    }
    g.prestaStore = buatStoreMemori();
  }
  return g.prestaStore;
}
