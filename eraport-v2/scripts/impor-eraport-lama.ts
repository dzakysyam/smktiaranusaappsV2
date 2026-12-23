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
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { rencanakanDryRunMigrasi, rencanakanImporEraport } from "../src/lib/impor/eraport-lama";

function nilaiArg(args: string[], flag: string): string | null {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1]! : null;
}

const hash12 = (v: string) => createHash("sha256").update(v.trim().toLowerCase()).digest("hex").slice(0, 12);

async function main() {
  const args = process.argv.slice(2);
  const backupPath = nilaiArg(args, "--backup");
  const berkas = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--backup");
  const uji = args.includes("--uji") || args.includes("--dry-run");
  const aktifkan = args.includes("--aktifkan");
  const isolasiDumpOnly = args.includes("--isolasi-dump-only");
  if (!berkas) throw new Error("Pakai: npm run impor:eraport-lama -- <berkas.sql> [--uji|--dry-run] [--backup <file.json>] [--aktifkan] [--isolasi-dump-only]");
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
  try {
    if (backupPath) {
      const snap = {
        dibuatPada: new Date().toISOString(),
        periode: await db.periode.findMany(),
        kelas: await db.kelas.findMany(),
        guru: await db.guru.findMany(),
        mapel: await db.mapel.findMany(),
        wali: await db.wali.findMany(),
        pengampu: await db.pengampu.findMany(),
        siswa: await db.siswa.findMany(),
        nilai: await db.nilai.findMany(),
      };
      writeFileSync(backupPath, JSON.stringify(snap, null, 2), "utf8");
    }

    const p = r.periode;
    const hasilTx = await db.$transaction(
      async (tx) => {
        const periodeAda = await tx.periode.findUnique({
          where: { tahunAjaran_semester: { tahunAjaran: p.tahunAjaran, semester: p.semester } },
        });
        const periodeId = periodeAda ? periodeAda.id : p.id;
        if (periodeAda) {
          if (aktifkan) await tx.periode.update({ where: { id: periodeId }, data: { aktif: true } });
        } else {
          await tx.periode.create({
            data: { id: periodeId, tahunAjaran: p.tahunAjaran, semester: p.semester, aktif: aktifkan, mulai: "", selesai: "" },
          });
        }
        if (aktifkan) await tx.periode.updateMany({ where: { id: { not: periodeId } }, data: { aktif: false } });

        const idKelas = new Map<string, string>();
        for (const k of r.kelas) {
          const row = await tx.kelas.upsert({ where: { nama: k.nama }, create: k, update: { tingkat: k.tingkat, program: k.program } });
          idKelas.set(k.nama, row.id);
        }

        const existingGurus = await tx.guru.findMany();
        const guruByUser = new Map(existingGurus.filter((g) => g.username).map((g) => [g.username!.trim().toLowerCase(), g]));
        const guruByNip = new Map(existingGurus.filter((g) => g.nip).map((g) => [g.nip!.trim().toLowerCase(), g]));
        const guruByLegacy = new Map(existingGurus.filter((g) => g.legacyId !== null).map((g) => [g.legacyId!, g]));

        const idGuru = new Map<number, string>();
        let guruTertautSso = 0;
        let guruBaruHistoris = 0;
        for (const g of r.guru) {
          const username = g.username ? (petaUser.get(g.username) ?? g.username) : null;
          const uKey = username?.trim().toLowerCase() ?? "";
          const nipKey = g.nip?.trim().toLowerCase() ?? "";
          const matched = (uKey ? guruByUser.get(uKey) : undefined) ?? (nipKey ? guruByNip.get(nipKey) : undefined) ?? guruByLegacy.get(g.legacyId);
          if (matched) {
            const row = await tx.guru.update({
              where: { id: matched.id },
              data: {
                legacyId: matched.legacyId ?? g.legacyId,
                nip: matched.nip ?? g.nip,
                username: matched.username ?? username,
                nama: matched.nama || g.nama,
              },
            });
            idGuru.set(g.legacyId, row.id);
            guruTertautSso++;
          } else {
            const row = await tx.guru.create({
              data: { legacyId: g.legacyId, nip: g.nip, username, nama: g.nama },
            });
            idGuru.set(g.legacyId, row.id);
            guruBaruHistoris++;
          }
        }

        const idMapel = new Map<number, string>();
        for (const m of r.mapel) {
          const row = await tx.mapel.upsert({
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
          await tx.pengampu.upsert({
            where: { periodeId_mapelId_kelasId: { periodeId, mapelId, kelasId } },
            create: { periodeId, mapelId, kelasId, guruId },
            update: { guruId },
          });
        }

        for (const w of r.wali) {
          const kelasId = idKelas.get(w.kelasNama);
          const guruId = idGuru.get(w.guruLegacyId);
          if (!kelasId || !guruId) continue;
          await tx.wali.upsert({
            where: { periodeId_kelasId: { periodeId, kelasId } },
            create: { periodeId, kelasId, guruId },
            update: { guruId },
          });
        }

        const existingSiswaList = await tx.siswa.findMany({ select: { id: true, nis: true, nisn: true, legacyId: true } });
        const harusIsolasiDumpOnly = isolasiDumpOnly || existingSiswaList.length > 0;
        const siswaByNis = new Map(existingSiswaList.map((s) => [s.nis, s]));
        const idSiswa = new Map<string, string>();
        const siswaDiisolasi: { nisHash: string; kelas: string }[] = [];
        let siswaDiperbarui = 0;
        let siswaBaru = 0;
        for (const s of r.siswa) {
          const kelasId = idKelas.get(s.kelasNama);
          if (!kelasId) continue;
          const existingSiswa = siswaByNis.get(s.nis);
          if (existingSiswa) {
            if ((!existingSiswa.nisn && s.nisn) || existingSiswa.legacyId === null) {
              await tx.siswa.update({
                where: { id: existingSiswa.id },
                data: {
                  nisn: existingSiswa.nisn || s.nisn,
                  legacyId: existingSiswa.legacyId ?? s.legacyId,
                },
              });
            }
            idSiswa.set(s.nis, existingSiswa.id);
            siswaDiperbarui++;
          } else if (harusIsolasiDumpOnly) {
            siswaDiisolasi.push({ nisHash: hash12(s.nis), kelas: s.kelasNama });
          } else {
            const row = await tx.siswa.create({
              data: { nis: s.nis, nisn: s.nisn, nama: s.nama, kelasId, legacyId: s.legacyId },
            });
            idSiswa.set(s.nis, row.id);
            siswaBaru++;
          }
        }

        const existingNilai = await tx.nilai.findMany({
          where: { periodeId },
          select: { siswaId: true, mapelId: true, status: true },
        });
        const nilaiStatusMap = new Map(existingNilai.map((n) => [`${n.siswaId}::${n.mapelId}`, n.status]));

        let dilewatiFinal = 0;
        let nilaiDiisolasi = 0;
        let nilaiDiproses = 0;
        const pada = new Date();
        const nilaiCreateBatch: {
          periodeId: string;
          siswaId: string;
          mapelId: string;
          nilaiAkhir: number | null;
          status: "DRAF";
          diperbaruiOleh: string;
          diperbaruiPada: Date;
        }[] = [];
        const nilaiUpdateBatch: { siswaId: string; mapelId: string; nilaiAkhir: number | null }[] = [];

        for (const v of r.nilai) {
          const siswaId = idSiswa.get(v.siswaNis);
          const mapelId = idMapel.get(v.mapelLegacyId);
          if (!siswaId || !mapelId) {
            if (!siswaId) nilaiDiisolasi++;
            continue;
          }
          const statusAda = nilaiStatusMap.get(`${siswaId}::${mapelId}`);
          if (statusAda === "FINAL") {
            dilewatiFinal++;
            continue;
          }
          if (statusAda === undefined) {
            nilaiCreateBatch.push({
              periodeId,
              siswaId,
              mapelId,
              nilaiAkhir: v.nilaiAkhir,
              status: "DRAF",
              diperbaruiOleh: "Impor eRapor lama",
              diperbaruiPada: pada,
            });
          } else {
            nilaiUpdateBatch.push({ siswaId, mapelId, nilaiAkhir: v.nilaiAkhir });
          }
          nilaiDiproses++;
        }

        for (let i = 0; i < nilaiCreateBatch.length; i += 1000) {
          await tx.nilai.createMany({ data: nilaiCreateBatch.slice(i, i + 1000), skipDuplicates: true });
        }
        for (const u of nilaiUpdateBatch) {
          await tx.nilai.update({
            where: { periodeId_siswaId_mapelId: { periodeId, siswaId: u.siswaId, mapelId: u.mapelId } },
            data: { nilaiAkhir: u.nilaiAkhir, diperbaruiOleh: "Impor eRapor lama", diperbaruiPada: pada },
          });
        }

        await tx.versiData.upsert({ where: { id: 1 }, create: { id: 1, versi: 2 }, update: { versi: { increment: 1 } } });
        return {
          periodeId,
          guruTertautSso,
          guruBaruHistoris,
          siswaBaru,
          siswaDiperbarui,
          siswaDiisolasi,
          nilaiDiproses,
          nilaiDiisolasi,
          dilewatiFinal,
        };
      },
      { maxWait: 20_000, timeout: 120_000 },
    );

    console.log(JSON.stringify({ mode: "tulis", ...ringkas, ...hasilTx }, null, 2));
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
