/**
 * Impor data PRESTA lama (dump MySQL) ke PRESTA v2 (PostgreSQL). Jalankan di server, BUKAN di laptop
 * pribadi, dan jangan menyalin dump ke repo: dump berisi data pribadi siswa.
 *
 *   npm run impor:presta-lama -- /srv/rahasia/presta_lama.sql --uji        # hanya hitung, tanpa menulis
 *   AKUN_SEKOLAH_FILE=/srv/rahasia/akun-sekolah.local.json \
 *   npm run impor:presta-lama -- /srv/rahasia/presta_lama.sql               # tulis ke DATABASE_URL
 *
 * - Aman diulang: semua baris dicocokkan lewat id lama (legacy_id) atau NIS.
 * - Kata sandi lama tidak dipindah. Daftar akun yang perlu dibuat di Humanis ditulis ke
 *   impor/akun-perlu-humanis.csv (nama pengguna + nama + peran lama, tanpa kata sandi).
 * - Output konsol hanya jumlah baris, tanpa nama atau NIS siswa.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { JADWAL_BAWAAN } from "../src/domain/presensi";
import { jamKeMenit } from "../src/domain/waktu";
import { rencanakanImpor } from "../src/lib/impor/presta-lama";

async function main() {
  const berkas = process.argv.slice(2).find((a) => !a.startsWith("--"));
  const uji = process.argv.includes("--uji");
  if (!berkas) throw new Error("Pakai: npm run impor:presta-lama -- <berkas.sql> [--uji]");
  const rencana = rencanakanImpor(readFileSync(berkas, "utf8"));
  const ringkas = {
    tahunAjaran: rencana.tahunAjaran.length,
    kelas: rencana.kelas.length,
    siswa: rencana.siswa.length,
    siswaAktif: rencana.siswa.filter((s) => s.status === "AKTIF").length,
    petugas: rencana.petugas.length,
    presensi: rencana.presensi.length,
    finalisasi: rencana.finalisasi.length,
    libur: rencana.libur.length,
    jadwal: rencana.jadwal.length,
    akunPerluHumanis: rencana.akunPerluHumanis.length,
    peringatan: rencana.peringatan.length,
  };
  if (uji) {
    console.log(JSON.stringify({ mode: "uji (tidak menulis)", ...ringkas }, null, 2));
    return;
  }
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL wajib diisi.");

  // Pemetaan nama pengguna lama -> nama pengguna Humanis (mis. admin -> admin.presta).
  const petaUser = new Map<string, string>();
  if (process.env.AKUN_SEKOLAH_FILE) {
    const akun = JSON.parse(readFileSync(process.env.AKUN_SEKOLAH_FILE, "utf8")) as { akun: { username: string; namaPenggunaLama?: string; aplikasiAsal: string }[] };
    for (const a of akun.akun) if (a.aplikasiAsal === "PRESTA" && a.namaPenggunaLama) petaUser.set(a.namaPenggunaLama, a.username);
  }
  const keHumanis = (u: string | null) => (u ? (petaUser.get(u) ?? u) : null);

  const db = new PrismaClient();
  try {
    for (const t of rencana.tahunAjaran) {
      await db.tahunAjaran.upsert({ where: { legacyId: t.legacyId }, create: t, update: { nama: t.nama, mulai: t.mulai, selesai: t.selesai, aktif: t.aktif } });
    }
    const idKelas = new Map<number, string>();
    for (const k of rencana.kelas) {
      const row = await db.kelas.upsert({
        where: { legacyId: k.legacyId },
        create: { legacyId: k.legacyId, nama: k.nama, waliUsername: keHumanis(k.waliUsername) },
        update: { nama: k.nama, waliUsername: keHumanis(k.waliUsername) },
      });
      idKelas.set(k.legacyId, row.id);
    }
    const idSiswa = new Map<number, string>();
    const kelasSiswa = new Map<number, string | null>();
    for (const s of rencana.siswa) {
      const kelasId = s.kelasLegacyId ? (idKelas.get(s.kelasLegacyId) ?? null) : null;
      const data = { nama: s.nama, jenisKelamin: s.jenisKelamin, status: s.status, kelasId, legacyId: s.legacyId };
      const row = await db.siswa.upsert({ where: { nis: s.nis }, create: { nis: s.nis, ...data }, update: data });
      idSiswa.set(s.legacyId, row.id);
      kelasSiswa.set(s.legacyId, kelasId);
    }
    for (const p of rencana.petugas) {
      const username = keHumanis(p.username)!;
      const sekretarisKelasId = p.sekretarisKelasLegacyId ? (idKelas.get(p.sekretarisKelasLegacyId) ?? null) : null;
      await db.petugas.upsert({
        where: { username },
        create: { username, nama: p.nama, admin: p.admin, piket: p.piket, sekretarisKelasId, aktif: true },
        update: { nama: p.nama, admin: p.admin, piket: p.piket, sekretarisKelasId },
      });
    }
    const batas = jamKeMenit(JADWAL_BAWAAN[0]!.batasMasuk);
    const presensi = rencana.presensi.flatMap((p) => {
      const siswaId = idSiswa.get(p.siswaLegacyId);
      if (!siswaId) return [];
      const menit = p.jamDatang ? jamKeMenit(p.jamDatang) : null;
      return [{
        siswaId,
        tanggal: p.tanggal,
        kelasId: kelasSiswa.get(p.siswaLegacyId) ?? null,
        status: p.status,
        terlambat: p.terlambat,
        menitTerlambat: p.terlambat && menit !== null ? Math.max(0, menit - batas) : 0,
        jamMasuk: p.jamDatang && p.status === "HADIR" ? new Date(`${p.tanggal}T${p.jamDatang}:00+07:00`) : null,
        sumberMasuk: "IMPOR" as const,
        catatan: p.keterangan ? `Presta lama: ${p.keterangan}`.slice(0, 600) : "Impor Presta lama",
        dicatatOleh: "impor-presta-lama",
      }];
    });
    for (let i = 0; i < presensi.length; i += 1000) {
      await db.presensi.createMany({ data: presensi.slice(i, i + 1000), skipDuplicates: true });
    }
    for (const f of rencana.finalisasi) {
      const kelasId = idKelas.get(f.kelasLegacyId);
      if (!kelasId) continue;
      await db.finalisasiKelas.upsert({
        where: { kelasId_tanggal: { kelasId, tanggal: f.tanggal } },
        create: { kelasId, tanggal: f.tanggal, oleh: "impor-presta-lama", olehNama: "Impor Presta lama", pada: f.pada ? new Date(`${f.pada.replace(" ", "T")}+07:00`) : new Date() },
        update: {},
      });
    }
    for (const l of rencana.libur) {
      await db.hariLibur.upsert({ where: { tanggal: l.tanggal }, create: l, update: { keterangan: l.keterangan } });
    }
    mkdirSync("impor", { recursive: true });
    const csv = ["nama_pengguna;nama;peran_lama", ...rencana.akunPerluHumanis.map((a) => [keHumanis(a.username), a.nama, a.peranLama].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";"))].join("\n");
    writeFileSync("impor/akun-perlu-humanis.csv", `﻿${csv}\n`, { mode: 0o600 });
    console.log(JSON.stringify({ mode: "tulis", ...ringkas, presensiDitulis: presensi.length }, null, 2));
    if (rencana.peringatan.length) console.log(`Peringatan (${rencana.peringatan.length}) ditulis ke impor/peringatan.txt`);
    writeFileSync("impor/peringatan.txt", rencana.peringatan.join("\n") + "\n", { mode: 0o600 });
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
