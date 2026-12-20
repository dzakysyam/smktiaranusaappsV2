import { MemoryPhotoStore, type PhotoMime, type ProfilePhotoStore } from "./profile-photo";

const g = globalThis as unknown as { eraportFoto?: ProfilePhotoStore };

/** Foto profil eRapor: PostgreSQL bila ada DATABASE_URL, memori saat pengembangan tanpa database. */
export async function ambilPhotoStore(): Promise<ProfilePhotoStore> {
  if (g.eraportFoto) return g.eraportFoto;
  if (!process.env.DATABASE_URL) {
    g.eraportFoto = new MemoryPhotoStore();
    return g.eraportFoto;
  }
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  g.eraportFoto = {
    async meta(subject) {
      return prisma.profilePhoto.findUnique({ where: { subject }, select: { subject: true, updatedAt: true } });
    },
    async get(subject) {
      const row = await prisma.profilePhoto.findUnique({ where: { subject } });
      return row ? { subject: row.subject, mime: row.mime as PhotoMime, bytes: new Uint8Array(row.bytes), updatedAt: row.updatedAt } : null;
    },
    async put(subject, mime, bytes) {
      const data = Buffer.from(bytes);
      return prisma.profilePhoto.upsert({ where: { subject }, create: { subject, mime, bytes: data }, update: { mime, bytes: data }, select: { subject: true, updatedAt: true } });
    },
    async remove(subject) {
      await prisma.profilePhoto.deleteMany({ where: { subject } });
    },
  };
  return g.eraportFoto;
}
