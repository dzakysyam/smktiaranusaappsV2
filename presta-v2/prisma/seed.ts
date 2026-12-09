/**
 * Seed PRESTA v2 (tanpa data contoh):
 * - Jadwal presensi bawaan Senin-Jumat bila tabel jadwal masih kosong.
 * - Petugas Admin Presta dan Guru Piket dari berkas akun sekolah (AKUN_SEKOLAH_FILE), bila ada.
 *   Wali kelas dan sekretaris kelas diisi oleh skrip impor Presta lama atau oleh Admin di Pengaturan.
 *
 *   AKUN_SEKOLAH_FILE=/srv/rahasia/akun-sekolah.local.json npm run db:seed
 */
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { JADWAL_BAWAAN } from "../src/domain/presensi";

type Akun = { username: string; nama: string; aktif: boolean; aplikasiAsal: string; presta?: { admin?: boolean; piket?: boolean } };

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL wajib diisi.");
  const db = new PrismaClient();
  try {
    if ((await db.jadwalPresensi.count()) === 0) {
      await db.jadwalPresensi.createMany({ data: JADWAL_BAWAAN.map((j) => ({ ...j })) });
      console.log("Jadwal bawaan dibuat (ubah di menu Pengaturan).");
    }
    const file = process.env.AKUN_SEKOLAH_FILE;
    if (!file) {
      console.log("AKUN_SEKOLAH_FILE tidak diisi: petugas tidak ditambahkan.");
      return;
    }
    const akun = (JSON.parse(readFileSync(file, "utf8")) as { akun: Akun[] }).akun.filter((a) => a.aktif && (a.presta?.admin || a.presta?.piket));
    for (const a of akun) {
      await db.petugas.upsert({
        where: { username: a.username },
        create: { username: a.username, nama: a.nama, admin: Boolean(a.presta?.admin), piket: Boolean(a.presta?.piket), aktif: true },
        update: { admin: Boolean(a.presta?.admin), piket: Boolean(a.presta?.piket) },
      });
    }
    console.log(`Petugas Presta dari berkas akun: ${akun.length}`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
