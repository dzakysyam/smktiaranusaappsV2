/**
 * Seed / reset data demo PRESTA v2 khusus lokal & staging (`NODE_ENV !== "production"`).
 * Membuat kelas uji, siswa sintetis (termasuk demo-student-001 agar selaras dengan akun demo Humanis 9000000001),
 * serta rekap presensi harian agar grafik dan tabel dapat diuji.
 *
 *   npx tsx prisma/seed-demo.ts
 *   npx tsx prisma/seed-demo.ts --reset
 */
import { PrismaClient, StatusKehadiran, StatusSiswa, SumberCatatan } from "@prisma/client";
import { JADWAL_BAWAAN } from "../src/domain/presensi";

async function main() {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") {
    throw new Error("Seed data demo PRESTA dilarang dijalankan pada produksi.");
  }
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error("DATABASE_URL wajib diisi untuk seed PRESTA.");
  }

  const db = new PrismaClient();
  const reset = process.argv.includes("--reset");

  try {
    if (reset) {
      const demoSiswa = await db.siswa.findMany({
        where: { OR: [{ nis: { startsWith: "DEMO-" } }, { nis: "demo-student-001" }] },
        select: { id: true },
      });
      const ids = demoSiswa.map((s) => s.id);
      if (ids.length > 0) {
        await db.presensi.deleteMany({ where: { siswaId: { in: ids } } });
        await db.kartuQr.deleteMany({ where: { siswaId: { in: ids } } });
        await db.siswa.deleteMany({ where: { id: { in: ids } } });
      }
      await db.kelas.deleteMany({ where: { nama: { endsWith: "(Uji)" } } });
      console.log("Reset data demo PRESTA selesai (hanya data DEMO-/Uji yang dihapus).");
      return;
    }

    if ((await db.jadwalPresensi.count()) === 0) {
      await db.jadwalPresensi.createMany({ data: JADWAL_BAWAAN.map((j) => ({ ...j })) });
    }

    const kelasDefs = [
      { nama: "X TJKT 1 (Uji)", waliUsername: "9000000000000004" },
      { nama: "XI TJKT 1 (Uji)", waliUsername: "9000000000000004" },
      { nama: "X MPLB 1 (Uji)", waliUsername: null },
    ];
    const kelasMap = new Map<string, string>();
    for (const k of kelasDefs) {
      const row = await db.kelas.upsert({
        where: { nama: k.nama },
        create: { nama: k.nama, waliUsername: k.waliUsername, aktif: true },
        update: { waliUsername: k.waliUsername, aktif: true },
      });
      kelasMap.set(k.nama, row.id);
    }

    const siswaDefs = [
      { nis: "demo-student-001", nama: "Demo Siswa Satu (Uji)", jk: "L", kelas: "XI TJKT 1 (Uji)", status: StatusSiswa.AKTIF },
      { nis: "DEMO-PRE-01", nama: "Siswa Uji Presta 01", jk: "L", kelas: "X TJKT 1 (Uji)", status: StatusSiswa.AKTIF },
      { nis: "DEMO-PRE-02", nama: "Siswa Uji Presta 02", jk: "P", kelas: "X TJKT 1 (Uji)", status: StatusSiswa.AKTIF },
      { nis: "DEMO-PRE-03", nama: "Siswa Uji Presta 03", jk: "L", kelas: "X TJKT 1 (Uji)", status: StatusSiswa.AKTIF },
      { nis: "DEMO-PRE-04", nama: "Siswa Uji Presta 04", jk: "P", kelas: "X MPLB 1 (Uji)", status: StatusSiswa.AKTIF },
      { nis: "DEMO-PRE-05", nama: "Siswa Uji Presta 05", jk: "L", kelas: "XI TJKT 1 (Uji)", status: StatusSiswa.AKTIF },
      { nis: "DEMO-PRE-06", nama: "Siswa Uji Presta Nonaktif", jk: "P", kelas: "X MPLB 1 (Uji)", status: StatusSiswa.KELUAR },
    ];

    const dates = ["2026-12-16", "2026-12-17", "2026-12-18", "2026-12-21", "2026-12-22"];
    for (let sIdx = 0; sIdx < siswaDefs.length; sIdx++) {
      const s = siswaDefs[sIdx]!;
      const kelasId = kelasMap.get(s.kelas)!;
      const saved = await db.siswa.upsert({
        where: { nis: s.nis },
        create: { nis: s.nis, nama: s.nama, jenisKelamin: s.jk, status: s.status, kelasId },
        update: { nama: s.nama, status: s.status, kelasId },
      });
      if (s.status !== StatusSiswa.AKTIF) continue;
      for (let dIdx = 0; dIdx < dates.length; dIdx++) {
        const tanggal = dates[dIdx]!;
        const status =
          sIdx === 3 && dIdx === 2
            ? StatusKehadiran.SAKIT
            : sIdx === 4 && dIdx === 1
              ? StatusKehadiran.IZIN
              : sIdx === 5 && dIdx === 3
                ? StatusKehadiran.TANPA_KETERANGAN
                : StatusKehadiran.HADIR;
        await db.presensi.upsert({
          where: { siswaId_tanggal: { siswaId: saved.id, tanggal } },
          create: {
            siswaId: saved.id,
            tanggal,
            kelasId,
            status,
            terlambat: sIdx === 2 && dIdx === 0,
            menitTerlambat: sIdx === 2 && dIdx === 0 ? 12 : 0,
            sumberMasuk: SumberCatatan.MANUAL,
            dicatatOleh: "demo-seed",
            catatan: "Data demo lokal PRESTA",
          },
          update: { status, kelasId },
        });
      }
    }
    console.log(JSON.stringify({ status: "ok", kelas: kelasDefs.length, siswa: siswaDefs.length }));
  } finally {
    await db.$disconnect();
  }
}

void main();
