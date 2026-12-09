import { prisma } from "./prisma";
import type { PhotoMime, ProfilePhotoStore } from "./profile-photo";

export const profilePhotoStore: ProfilePhotoStore = {
  async meta(subject) {
    const row = await prisma.profilePhoto.findUnique({ where: { subject }, select: { subject: true, updatedAt: true } });
    return row ?? null;
  },
  async get(subject) {
    const row = await prisma.profilePhoto.findUnique({ where: { subject } });
    return row ? { subject: row.subject, mime: row.mime as PhotoMime, bytes: new Uint8Array(row.bytes), updatedAt: row.updatedAt } : null;
  },
  async put(subject, mime, bytes) {
    const data = Buffer.from(bytes);
    const row = await prisma.profilePhoto.upsert({
      where: { subject },
      create: { subject, mime, bytes: data },
      update: { mime, bytes: data },
      select: { subject: true, updatedAt: true },
    });
    return row;
  },
  async remove(subject) {
    await prisma.profilePhoto.deleteMany({ where: { subject } });
  },
};
