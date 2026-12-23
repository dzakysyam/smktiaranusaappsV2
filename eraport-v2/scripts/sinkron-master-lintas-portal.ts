/**
 * Sinkronisasi idempoten data master resmi (periode aktif, kelas, siswa aktif, guru SSO)
 * dari sumber Supabase sekolah ke database PostgreSQL eRapor.
 *
 * Output HANYA berupa angka ringkasan (TANPA nama/NISN/password/secret).
 *
 *   SOURCE_DATABASE_URL=... DATABASE_URL=... npx tsx scripts/sinkron-master-lintas-portal.ts --dry-run
 *   SOURCE_DATABASE_URL=... DATABASE_URL=... npx tsx scripts/sinkron-master-lintas-portal.ts --backup <path.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { pecahNamaKelas } from "../src/lib/impor/eraport-lama";

export type MasterPayload = {
  periode: { id: string; tahunAjaran: string; semester: "GANJIL" | "GENAP"; aktif: boolean; mulai: string; selesai: string }[];
  kelas: { nama: string; tingkat: string; program: string }[];
  siswa: { nis: string; nisn: string | null; nama: string; namaKelas: string; status: "AKTIF" | "PINDAH" | "NONAKTIF" }[];
  guru: { username: string; nip: string | null; nama: string }[];
};

function argValue(args: string[], flag: string): string | null {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1]! : null;
}

async function muatDariPayload(inputJson: string): Promise<MasterPayload> {
  return JSON.parse(readFileSync(inputJson, "utf8")) as MasterPayload;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const backupPath = argValue(args, "--backup");
  const inputJson = argValue(args, "--input-json");

  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL eRapor wajib diisi.");
  if (!inputJson) throw new Error("Sediakan --input-json <payload.json> dari sumber resmi sekolah.");

  const data = await muatDariPayload(inputJson);
  const db = new PrismaClient();

  try {
    const [exPeriode, exKelas, exSiswa, exGuru, exWali] = await Promise.all([
      db.periode.findMany(),
      db.kelas.findMany(),
      db.siswa.findMany(),
      db.guru.findMany(),
      db.wali.findMany(),
    ]);

    const pSet = new Set(exPeriode.map((p) => p.id));
    const kMap = new Map(exKelas.map((k) => [k.nama.toLowerCase(), k]));
    const sMap = new Map(exSiswa.map((s) => [s.nis.toLowerCase(), s]));
    const gByUser = new Map(exGuru.filter((g) => g.username).map((g) => [g.username!.toLowerCase(), g]));
    const gByNip = new Map(exGuru.filter((g) => g.nip).map((g) => [g.nip!.toLowerCase(), g]));

    let periodeBaru = 0;
    let periodeDiperbarui = 0;
    for (const p of data.periode) {
      const lama = exPeriode.find((x) => x.id === p.id);
      if (!lama) periodeBaru++;
      else if (lama.aktif !== p.aktif || lama.tahunAjaran !== p.tahunAjaran || lama.semester !== p.semester) periodeDiperbarui++;
    }

    let kelasBaru = 0;
    let kelasSudahAda = 0;
    const allKelasNames = new Set([...data.kelas.map((k) => k.nama), ...data.siswa.map((s) => s.namaKelas)].filter(Boolean));
    for (const nama of allKelasNames) {
      if (kMap.has(nama.toLowerCase())) kelasSudahAda++;
      else kelasBaru++;
    }

    const seenNis = new Set<string>();
    let siswaDipetakan = 0;
    let siswaDitambah = 0;
    let siswaDiperbarui = 0;
    let siswaDuplikat = 0;
    let siswaDitolak = 0;
    for (const s of data.siswa) {
      const nis = (s.nis ?? "").trim();
      const nama = (s.nama ?? "").trim();
      const namaKelas = (s.namaKelas ?? "").trim();
      if (!nis || !nama || !namaKelas) {
        siswaDitolak++;
        continue;
      }
      const key = nis.toLowerCase();
      if (seenNis.has(key)) {
        siswaDuplikat++;
        continue;
      }
      seenNis.add(key);
      siswaDipetakan++;
      const lama = sMap.get(key);
      if (!lama) siswaDitambah++;
      else {
        const nextNisn = s.nisn?.trim() || lama.nisn;
        const targetKelasId = kMap.get(namaKelas.toLowerCase())?.id ?? null;
        if (lama.nama !== nama || lama.nisn !== nextNisn || lama.status !== s.status || (targetKelasId && lama.kelasId !== targetKelasId)) {
          siswaDiperbarui++;
        }
      }
    }

    let guruBaru = 0;
    let guruCocok = 0;
    let guruDiperbarui = 0;
    for (const g of data.guru) {
      const u = g.username.trim().toLowerCase();
      const nip = g.nip?.trim().toLowerCase() ?? "";
      const lama = gByUser.get(u) ?? (nip ? gByNip.get(nip) : undefined);
      if (!lama) guruBaru++;
      else {
        guruCocok++;
        if (lama.nama !== g.nama.trim() || (nip && lama.nip !== g.nip)) guruDiperbarui++;
      }
    }

    const ringkasan = {
      mode: dryRun ? "dry-run" : "apply",
      periode: { total: data.periode.length, baru: periodeBaru, diperbarui: periodeDiperbarui, sudahAda: pSet.size },
      kelas: { total: allKelasNames.size, baru: kelasBaru, sudahAda: kelasSudahAda },
      siswa: { dipetakan: siswaDipetakan, ditambah: siswaDitambah, diperbarui: siswaDiperbarui, duplikat: siswaDuplikat, ditolak: siswaDitolak },
      guru: { total: data.guru.length, baru: guruBaru, cocok: guruCocok, diperbarui: guruDiperbarui },
      waliKelasTersimpan: exWali.length,
    };

    if (dryRun) {
      console.log(JSON.stringify(ringkasan, null, 2));
      return;
    }

    if (backupPath) {
      const snapshot = {
        dibuatPada: new Date().toISOString(),
        periode: exPeriode,
        kelas: exKelas,
        guru: exGuru,
        wali: exWali,
        siswa: exSiswa,
      };
      writeFileSync(backupPath, JSON.stringify(snapshot, null, 2), "utf8");
    }

    await db.$transaction(async (tx) => {
      for (const p of data.periode) {
        if (p.aktif) await tx.periode.updateMany({ where: { id: { not: p.id } }, data: { aktif: false } });
        await tx.periode.upsert({
          where: { id: p.id },
          create: { id: p.id, tahunAjaran: p.tahunAjaran, semester: p.semester, aktif: p.aktif, mulai: p.mulai, selesai: p.selesai },
          update: { tahunAjaran: p.tahunAjaran, semester: p.semester, aktif: p.aktif, mulai: p.mulai, selesai: p.selesai },
        });
      }

      const kelasIdMap = new Map((await tx.kelas.findMany()).map((k) => [k.nama.toLowerCase(), k.id]));
      for (const k of data.kelas) {
        const nama = k.nama.trim();
        const key = nama.toLowerCase();
        if (!kelasIdMap.has(key)) {
          const pecah = pecahNamaKelas(nama);
          const created = await tx.kelas.create({
            data: { nama, tingkat: k.tingkat || pecah.tingkat, program: k.program || pecah.program },
          });
          kelasIdMap.set(key, created.id);
        }
      }

      const seen = new Set<string>();
      const siswaExisting = new Map((await tx.siswa.findMany()).map((s) => [s.nis.toLowerCase(), s]));
      for (const s of data.siswa) {
        const nis = (s.nis ?? "").trim();
        const nama = (s.nama ?? "").trim();
        const namaKelas = (s.namaKelas ?? "").trim();
        if (!nis || !nama || !namaKelas) continue;
        const key = nis.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        let kelasId = kelasIdMap.get(namaKelas.toLowerCase());
        if (!kelasId) {
          const pecah = pecahNamaKelas(namaKelas);
          const created = await tx.kelas.create({ data: { nama: namaKelas, tingkat: pecah.tingkat, program: pecah.program } });
          kelasId = created.id;
          kelasIdMap.set(namaKelas.toLowerCase(), kelasId);
        }
        const nisn = s.nisn?.trim() || null;
        const lama = siswaExisting.get(key);
        if (!lama) {
          const created = await tx.siswa.create({ data: { nis, nisn, nama, kelasId, status: s.status } });
          siswaExisting.set(key, created);
        } else {
          const nextNisn = nisn ?? lama.nisn;
          if (lama.nama !== nama || lama.nisn !== nextNisn || lama.kelasId !== kelasId || lama.status !== s.status) {
            await tx.siswa.update({ where: { id: lama.id }, data: { nama, nisn: nextNisn, kelasId, status: s.status } });
          }
        }
      }

      const guruAll = await tx.guru.findMany();
      const guruMapUser = new Map(guruAll.filter((g) => g.username).map((g) => [g.username!.toLowerCase(), g]));
      const guruMapNip = new Map(guruAll.filter((g) => g.nip).map((g) => [g.nip!.toLowerCase(), g]));
      for (const g of data.guru) {
        const username = g.username.trim().toLowerCase();
        const nip = g.nip?.trim() || null;
        const nama = g.nama.trim();
        const lama = guruMapUser.get(username) ?? (nip ? guruMapNip.get(nip.toLowerCase()) : undefined);
        if (!lama) {
          const created = await tx.guru.create({ data: { username, nip, nama } });
          guruMapUser.set(username, created);
        } else if (lama.nama !== nama || lama.username !== username || (nip && lama.nip !== nip)) {
          await tx.guru.update({ where: { id: lama.id }, data: { nama, username, nip: nip ?? lama.nip } });
        }
      }

      await tx.versiData.upsert({ where: { id: 1 }, create: { id: 1, versi: 2 }, update: { versi: { increment: 1 } } });
    }, { timeout: 90_000 });

    console.log(JSON.stringify(ringkasan, null, 2));
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
