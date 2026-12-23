/**
 * Impor sekali dari dump MySQL eRapor PHP lama ke PostgreSQL eRapor v2. Jalankan di server sekolah,
 * jangan menyalin dump ke repo (berisi data pribadi siswa). Output hanya jumlah baris.
 *
 *   npm run impor:eraport-lama -- /srv/rahasia/eraport_lama.sql --uji          # pratinjau, tidak menulis
 *   npm run impor:eraport-lama -- /srv/rahasia/eraport_lama.sql                # tulis ke DATABASE_URL
 *   npm run impor:eraport-lama -- <dump> --aktifkan                            # jadikan periode impor aktif
 *
 * Opsional: AKUN_SEKOLAH_FILE=/srv/rahasia/akun-sekolah.local.json memetakan username guru lama ke
 * username Humanis (field namaPenggunaLama, aplikasiAsal "ERAPORT"), agar guru tertaut saat SSO.
 *
 * Aman diulang: semua baris di-upsert lewat legacy_id / NIS / nama kelas. Nilai yang sudah FINAL di
 * eRapor v2 tidak ditimpa oleh impor ulang.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { rencanakanDryRunMigrasi, rencanakanImporEraport } from "../src/lib/impor/eraport-lama";

function nilaiArg(args: string[], flag: string): string | null {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1]! : null;
}

async function main() {
  const args = process.argv.slice(2);
  const backupPath = nilaiArg(args, "--backup");
  const berkas = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--backup");
  const uji = args.includes("--uji") || args.includes("--dry-run");
  const aktifkan = args.includes("--aktifkan");
  if (!berkas) throw new Error("Pakai: npm run impor:eraport-lama -- <berkas.sql> [--uji|--dry-run] [--backup <file.json>] [--aktifkan]");
  const sql = readFileSync(berkas, "utf8");
  const r = rencanakanImporEraport(sql);
  if (uji) {
    let laporan;
    if (process.env.DATABASE_URL) {
      const db = new PrismaClient();
      const [gList, kList, pList, wList] = await Promise.all([db.guru.findMany(), db.kelas.findMany(), db.periode.findMany(), db.wali.findMany()]);
      const kelasById = new Map(kList.map((k) => [k.id, k.nama]));
      laporan = rencanakanDryRunMigrasi(sql, {
        ssoGuruUsernames: gList.map((g) => g.username).filter((x): x is string => Boolean(x)),
        existingGuru: gList,
        existingKelasNama: kList.map((k) => k.nama),
        existingPeriodeIds: pList.map((p) => p.id),
        existingWaliKeys: wList.map((w) => `${w.periodeId}::${(kelasById.get(w.kelasId) ?? "").toLowerCase()}`),
      });
      await db.$disconnect();
    } else {
      laporan = rencanakanDryRunMigrasi(sql, { ssoGuruUsernames: [], existingGuru: [], existingKelasNama: [], existingPeriodeIds: [], existingWaliKeys: [] });
    }
    console.log(JSON.stringify({ mode: "dry-run (tidak menulis)", ...laporan }, null, 2));
    return;
  }
  const ringkas = {
    periode: r.periode ? `${r.periode.tahunAjaran} ${r.periode.semester}` : null,
    kelas: r.kelas.length,
    guru: r.guru.length,
    mapel: r.mapel.length,
    pengampu: r.pengampu.length,
    wali: r.wali.length,
    siswa: r.siswa.length,
    nilai: r.nilai.length,
    peringatan: r.peringatan,
  };
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL wajib diisi.");
  if (!r.periode) throw new Error("Periode tidak terbaca dari dump; impor dihentikan.");

  const petaUser = new Map<string, string>();
  if (process.env.AKUN_SEKOLAH_FILE) {
    const akun = JSON.parse(readFileSync(process.env.AKUN_SEKOLAH_FILE, "utf8")) as { akun: { username: string; namaPenggunaLama?: string; aplikasiAsal: string }[] };
    for (const a of akun.akun) if (a.aplikasiAsal === "ERAPORT" && a.namaPenggunaLama) petaUser.set(a.namaPenggunaLama, a.username);
  }

  const db = new PrismaClient();
  if (backupPath) {
    const snap = {
      dibuatPada: new Date().toISOString(),
      periode: await db.periode.findMany(),
      kelas: await db.kelas.findMany(),
      guru: await db.guru.findMany(),
      wali: await db.wali.findMany(),
      pengampu: await db.pengampu.findMany(),
      siswa: await db.siswa.findMany(),
      nilai: await db.nilai.findMany(),
    };
    writeFileSync(backupPath, JSON.stringify(snap, null, 2), "utf8");
  }
  const p = r.periode;
  await db.periode.upsert({
    where: { id: p.id },
    create: { id: p.id, tahunAjaran: p.tahunAjaran, semester: p.semester, aktif: aktifkan, mulai: "", selesai: "" },
    update: aktifkan ? { aktif: true } : {},
  });
  if (aktifkan) await db.periode.updateMany({ where: { id: { not: p.id } }, data: { aktif: false } });

  const idKelas = new Map<string, string>();
  for (const k of r.kelas) {
    const row = await db.kelas.upsert({ where: { nama: k.nama }, create: k, update: { tingkat: k.tingkat, program: k.program } });
    idKelas.set(k.nama, row.id);
  }
  const idGuru = new Map<number, string>();
  for (const g of r.guru) {
    const username = g.username ? (petaUser.get(g.username) ?? g.username) : null;
    const row = await db.guru.upsert({
      where: { legacyId: g.legacyId },
      create: { legacyId: g.legacyId, nip: g.nip, username, nama: g.nama },
      update: { nip: g.nip, username, nama: g.nama },
    });
    idGuru.set(g.legacyId, row.id);
  }
  const idMapel = new Map<number, string>();
  for (const m of r.mapel) {
    const row = await db.mapel.upsert({
      where: { legacyId: m.legacyId },
      create: { ...m, wajibTerkonfirmasi: false },
      update: { kode: m.kode, nama: m.nama, kelompok: m.kelompok, tingkatJurusan: m.tingkatJurusan, urutan: m.urutan },
    });
    idMapel.set(m.legacyId, row.id);
  }
  for (const x of r.pengampu) {
    const mapelId = idMapel.get(x.mapelLegacyId);
    const kelasId = idKelas.get(x.kelasNama);
    const guruId = idGuru.get(x.guruLegacyId);
    if (!mapelId || !kelasId || !guruId) continue;
    await db.pengampu.upsert({ where: { periodeId_mapelId_kelasId: { periodeId: p.id, mapelId, kelasId } }, create: { periodeId: p.id, mapelId, kelasId, guruId }, update: { guruId } });
  }
  for (const w of r.wali) {
    const kelasId = idKelas.get(w.kelasNama);
    const guruId = idGuru.get(w.guruLegacyId);
    if (!kelasId || !guruId) continue;
    await db.wali.upsert({ where: { periodeId_kelasId: { periodeId: p.id, kelasId } }, create: { periodeId: p.id, kelasId, guruId }, update: { guruId } });
  }
  const idSiswa = new Map<string, string>();
  for (const s of r.siswa) {
    const kelasId = idKelas.get(s.kelasNama);
    if (!kelasId) continue;
    const row = await db.siswa.upsert({
      where: { nis: s.nis },
      create: { nis: s.nis, nisn: s.nisn, nama: s.nama, kelasId, legacyId: s.legacyId },
      update: { nisn: s.nisn, nama: s.nama, kelasId },
    });
    idSiswa.set(s.nis, row.id);
  }
  let dilewatiFinal = 0;
  const pada = new Date();
  for (const v of r.nilai) {
    const siswaId = idSiswa.get(v.siswaNis);
    const mapelId = idMapel.get(v.mapelLegacyId);
    if (!siswaId || !mapelId) continue;
    const ada = await db.nilai.findUnique({ where: { periodeId_siswaId_mapelId: { periodeId: p.id, siswaId, mapelId } } });
    if (ada?.status === "FINAL") {
      dilewatiFinal++;
      continue;
    }
    await db.nilai.upsert({
      where: { periodeId_siswaId_mapelId: { periodeId: p.id, siswaId, mapelId } },
      create: { periodeId: p.id, siswaId, mapelId, nilaiAkhir: v.nilaiAkhir, status: "DRAF", diperbaruiOleh: "Impor eRapor lama", diperbaruiPada: pada },
      update: { nilaiAkhir: v.nilaiAkhir, diperbaruiOleh: "Impor eRapor lama", diperbaruiPada: pada },
    });
  }
  await db.versiData.upsert({ where: { id: 1 }, create: { id: 1, versi: 2 }, update: { versi: { increment: 1 } } });
  console.log(JSON.stringify({ mode: "tulis", ...ringkas, nilaiFinalTidakDitimpa: dilewatiFinal }, null, 2));
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
