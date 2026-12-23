/**
 * Seed / reset data dummy eRapor KHUSUS LOKAL & STAGING (PostgreSQL).
 * Menolak berjalan di produksi (`NODE_ENV=production` atau `VERCEL_ENV=production`).
 *
 *   npm run seed:uji          # isi data uji ("Siswa Uji 01" .. "Siswa Uji 24", 2 periode, nilai & ranking)
 *   npm run seed:uji:reset    # hapus seluruh data uji (berawalan "uji-") tanpa menyentuh data asli
 */
import { PrismaClient } from "@prisma/client";
import { buatDataUjiLokal, PREFIX_UJI } from "../src/lib/store/demo-lokal";

async function main() {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") {
    throw new Error("Seed data uji dilarang dijalankan pada environment produksi.");
  }
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error("DATABASE_URL wajib diisi untuk seed PostgreSQL. Untuk uji tanpa DB, jalankan dev dengan ERAPORT_LOCAL_DEMO=1.");
  }

  const reset = process.argv.includes("--reset");
  const db = new PrismaClient();

  try {
    if (reset) {
      await db.jadwalPelajaran.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.riwayatFeedback.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.balasanFeedback.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.feedbackUtas.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.riwayatTindakLanjut.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.tindakLanjut.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.notifikasi.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.agenda.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.anggotaRapor.deleteMany({ where: { periodeId: { startsWith: PREFIX_UJI } } });
      await db.raporKelas.deleteMany({ where: { periodeId: { startsWith: PREFIX_UJI } } });
      await db.catatanUjian.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.ujian.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.nilai.deleteMany({ where: { periodeId: { startsWith: PREFIX_UJI } } });
      await db.ambang.deleteMany({ where: { periodeId: { startsWith: PREFIX_UJI } } });
      await db.wali.deleteMany({ where: { periodeId: { startsWith: PREFIX_UJI } } });
      await db.pengampu.deleteMany({ where: { periodeId: { startsWith: PREFIX_UJI } } });
      await db.siswa.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.mapel.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.guru.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.kelas.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      await db.periode.deleteMany({ where: { id: { startsWith: PREFIX_UJI } } });
      console.log("Reset data uji eRapor selesai.");
      return;
    }

    const d = buatDataUjiLokal();
    for (const p of d.periode ?? []) {
      await db.periode.upsert({ where: { id: p.id }, create: p, update: { aktif: p.aktif, mulai: p.mulai, selesai: p.selesai } });
    }
    for (const k of d.kelas ?? []) {
      await db.kelas.upsert({ where: { id: k.id }, create: k, update: { nama: k.nama, tingkat: k.tingkat, program: k.program } });
    }
    for (const g of d.guru ?? []) {
      await db.guru.upsert({ where: { id: g.id }, create: g, update: { nip: g.nip, username: g.username, nama: g.nama } });
    }
    for (const m of d.mapel ?? []) {
      await db.mapel.upsert({ where: { id: m.id }, create: m, update: { nama: m.nama, wajib: m.wajib, wajibTerkonfirmasi: m.wajibTerkonfirmasi } });
    }
    for (const x of d.pengampu ?? []) {
      await db.pengampu.upsert({
        where: { periodeId_mapelId_kelasId: { periodeId: x.periodeId, mapelId: x.mapelId, kelasId: x.kelasId } },
        create: x,
        update: { guruId: x.guruId },
      });
    }
    for (const w of d.wali ?? []) {
      await db.wali.upsert({
        where: { periodeId_kelasId: { periodeId: w.periodeId, kelasId: w.kelasId } },
        create: w,
        update: { guruId: w.guruId },
      });
    }
    for (const s of d.siswa ?? []) {
      await db.siswa.upsert({ where: { id: s.id }, create: s, update: { nama: s.nama, kelasId: s.kelasId, status: s.status } });
    }
    for (const a of d.ambang ?? []) {
      await db.ambang.upsert({
        where: { periodeId_mapelId: { periodeId: a.periodeId, mapelId: a.mapelId } },
        create: { ...a, ditetapkanOleh: "Seed Data Uji" },
        update: { nilai: a.nilai, istilah: a.istilah, sumber: a.sumber },
      });
    }
    for (const n of d.nilai ?? []) {
      await db.nilai.upsert({
        where: { periodeId_siswaId_mapelId: { periodeId: n.periodeId, siswaId: n.siswaId, mapelId: n.mapelId } },
        create: { ...n, diperbaruiPada: new Date(n.diperbaruiPada) },
        update: { nilaiAkhir: n.nilaiAkhir, status: n.status, diperbaruiOleh: n.diperbaruiOleh, diperbaruiPada: new Date(n.diperbaruiPada) },
      });
    }
    for (const u of d.ujian ?? []) {
      await db.ujian.upsert({ where: { id: u.id }, create: u, update: { nama: u.nama, tanggal: u.tanggal } });
    }
    for (const c of d.catatanUjian ?? []) {
      await db.catatanUjian.upsert({
        where: { id: c.id },
        create: { ...c, dicatatPada: new Date(c.dicatatPada), diperbaruiPada: new Date(c.diperbaruiPada) },
        update: { status: c.status, alasan: c.alasan, diperbaruiPada: new Date(c.diperbaruiPada) },
      });
    }
    if (d.anggotaRapor?.length) {
      await db.anggotaRapor.createMany({ data: d.anggotaRapor, skipDuplicates: true });
    }
    for (const r of d.raporKelas ?? []) {
      await db.raporKelas.upsert({
        where: { periodeId_kelasId: { periodeId: r.periodeId, kelasId: r.kelasId } },
        create: { ...r, diperbaruiPada: new Date(r.diperbaruiPada) },
        update: { status: r.status, diperbaruiPada: new Date(r.diperbaruiPada) },
      });
    }
    for (const ag of d.agenda ?? []) {
      await db.agenda.upsert({ where: { id: ag.id }, create: ag, update: { judul: ag.judul, mulai: ag.mulai, selesai: ag.selesai } });
    }
    for (const nf of d.notifikasi ?? []) {
      await db.notifikasi.upsert({
        where: { id: nf.id },
        create: { ...nf, dibacaPada: nf.dibacaPada ? new Date(nf.dibacaPada) : null, dibuatPada: new Date(nf.dibuatPada) },
        update: { judul: nf.judul, ringkasan: nf.ringkasan },
      });
    }
    for (const tl of d.tindakLanjut ?? []) {
      await db.tindakLanjut.upsert({
        where: { id: tl.id },
        create: { ...tl, dibuatPada: new Date(tl.dibuatPada), diperbaruiPada: new Date(tl.diperbaruiPada) },
        update: { status: tl.status, hasil: tl.hasil, diperbaruiPada: new Date(tl.diperbaruiPada) },
      });
    }
    for (const rtl of d.riwayatTindakLanjut ?? []) {
      await db.riwayatTindakLanjut.upsert({
        where: { id: rtl.id },
        create: { ...rtl, pada: new Date(rtl.pada) },
        update: { catatan: rtl.catatan },
      });
    }
    for (const fb of d.feedbackUtas ?? []) {
      await db.feedbackUtas.upsert({
        where: { id: fb.id },
        create: { ...fb, dibuatPada: new Date(fb.dibuatPada), diperbaruiPada: new Date(fb.diperbaruiPada) },
        update: { status: fb.status, diperbaruiPada: new Date(fb.diperbaruiPada) },
      });
    }
    for (const bfb of d.balasanFeedback ?? []) {
      await db.balasanFeedback.upsert({
        where: { id: bfb.id },
        create: { ...bfb, pada: new Date(bfb.pada) },
        update: { isi: bfb.isi },
      });
    }
    for (const rfb of d.riwayatFeedback ?? []) {
      await db.riwayatFeedback.upsert({
        where: { id: rfb.id },
        create: { ...rfb, pada: new Date(rfb.pada) },
        update: { catatan: rfb.catatan },
      });
    }
    for (const j of d.jadwal ?? []) {
      await db.jadwalPelajaran.upsert({
        where: { id: j.id },
        create: { ...j, dibuatPada: new Date(j.dibuatPada) },
        update: { mapelNama: j.mapelNama, guruNama: j.guruNama, jamMulai: j.jamMulai, jamSelesai: j.jamSelesai, ruang: j.ruang },
      });
    }

    console.log(
      JSON.stringify(
        {
          status: "ok",
          periode: d.periode?.length ?? 0,
          kelas: d.kelas?.length ?? 0,
          siswa: d.siswa?.length ?? 0,
          nilai: d.nilai?.length ?? 0,
          jadwal: d.jadwal?.length ?? 0,
          tindakLanjut: d.tindakLanjut?.length ?? 0,
          feedback: d.feedbackUtas?.length ?? 0,
          notifikasi: d.notifikasi?.length ?? 0,
        },
        null,
        2,
      ),
    );
  } finally {
    await db.$disconnect();
  }
}

void main();
