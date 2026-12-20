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
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { rencanakanImporEraport } from "../src/lib/impor/eraport-lama";

async function main() {
  const berkas = process.argv.slice(2).find((a) => !a.startsWith("--"));
  const uji = process.argv.includes("--uji");
  const aktifkan = process.argv.includes("--aktifkan");
  if (!berkas) throw new Error("Pakai: npm run impor:eraport-lama -- <berkas.sql> [--uji] [--aktifkan]");
  const r = rencanakanImporEraport(readFileSync(berkas, "utf8"));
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
  if (uji) {
    console.log(JSON.stringify({ mode: "uji (tidak menulis)", ...ringkas }, null, 2));
    return;
  }
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL wajib diisi.");
  if (!r.periode) throw new Error("Periode tidak terbaca dari dump; impor dihentikan.");

  const petaUser = new Map<string, string>();
  if (process.env.AKUN_SEKOLAH_FILE) {
    const akun = JSON.parse(readFileSync(process.env.AKUN_SEKOLAH_FILE, "utf8")) as { akun: { username: string; namaPenggunaLama?: string; aplikasiAsal: string }[] };
    for (const a of akun.akun) if (a.aplikasiAsal === "ERAPORT" && a.namaPenggunaLama) petaUser.set(a.namaPenggunaLama, a.username);
  }

  const db = new PrismaClient();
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
