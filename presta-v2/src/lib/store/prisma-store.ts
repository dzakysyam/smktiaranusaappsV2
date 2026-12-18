import { Prisma, type PrismaClient } from "@prisma/client";
import { JADWAL_BAWAAN, type Jadwal } from "@/domain/presensi";
import type {
  Finalisasi,
  HasilTulis,
  Jejak,
  KartuQr,
  Kelas,
  KontakOrangTua,
  LogPindai,
  NotifikasiKeluar,
  OutboxLaporan,
  Pengajuan,
  Petugas,
  Presensi,
  PrestaStore,
  Siswa,
  TautanKontak,
} from "./types";

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

type BarisPresensi = Prisma.PresensiGetPayload<object>;
function keP(r: BarisPresensi): Presensi {
  return {
    id: r.id,
    siswaId: r.siswaId,
    tanggal: r.tanggal,
    kelasId: r.kelasId,
    status: r.status,
    terlambat: r.terlambat,
    menitTerlambat: r.menitTerlambat,
    jamMasuk: iso(r.jamMasuk),
    jamPulang: iso(r.jamPulang),
    sumberMasuk: r.sumberMasuk,
    sumberPulang: r.sumberPulang,
    catatan: r.catatan,
    dicatatOleh: r.dicatatOleh,
    diperbaruiPada: r.diperbaruiPada.toISOString(),
  };
}

function keKartu(r: Prisma.KartuQrGetPayload<object>): KartuQr {
  return {
    id: r.id,
    siswaId: r.siswaId,
    tokenHash: r.tokenHash,
    tokenCipher: r.tokenCipher,
    dibuatOleh: r.dibuatOleh,
    dibuatPada: r.dibuatPada.toISOString(),
    dicabutPada: iso(r.dicabutPada),
    alasanCabut: r.alasanCabut,
  };
}

function keSiswa(r: Prisma.SiswaGetPayload<object>): Siswa {
  return { id: r.id, nis: r.nis, nama: r.nama, jenisKelamin: r.jenisKelamin === "L" || r.jenisKelamin === "P" ? r.jenisKelamin : null, status: r.status, kelasId: r.kelasId };
}

function kePengajuan(r: Prisma.PengajuanGetPayload<object>): Pengajuan {
  return {
    id: r.id,
    siswaId: r.siswaId,
    kelasId: r.kelasId,
    tanggal: r.tanggal,
    jenis: r.jenis,
    statusDiminta: r.statusDiminta,
    alasan: r.alasan,
    diajukanOleh: r.diajukanOleh,
    diajukanOlehNama: r.diajukanOlehNama,
    diajukanPada: r.diajukanPada.toISOString(),
    status: r.status,
    diputuskanOleh: r.diputuskanOleh,
    diputuskanOlehNama: r.diputuskanOlehNama,
    diputuskanPada: iso(r.diputuskanPada),
    catatanPutusan: r.catatanPutusan,
  };
}

function keFinal(r: Prisma.FinalisasiKelasGetPayload<object>): Finalisasi {
  return { kelasId: r.kelasId, tanggal: r.tanggal, oleh: r.oleh, olehNama: r.olehNama, pada: r.pada.toISOString(), jumlahTanpaKeterangan: r.jumlahTanpaKeterangan };
}

function keOutbox(r: Prisma.OutboxLaporanGetPayload<object>): OutboxLaporan {
  return {
    id: r.id,
    periode: r.periode,
    versi: r.versi,
    payload: (r.payload ?? {}) as Record<string, unknown>,
    status: r.status,
    percobaan: r.percobaan,
    berikutnya: r.berikutnya.toISOString(),
    galatTerakhir: r.galatTerakhir,
    terkirimPada: iso(r.terkirimPada),
  };
}

function keKontak(r: Prisma.KontakOrangTuaGetPayload<object>): KontakOrangTua {
  return {
    id: r.id, siswaId: r.siswaId, nama: r.nama, hubungan: r.hubungan, noWa: r.noWa, email: r.email,
    kirimWa: r.kirimWa, kirimEmail: r.kirimEmail, sumber: r.sumber, persetujuanPada: iso(r.persetujuanPada),
    dibuatPada: r.dibuatPada.toISOString(), diperbaruiPada: r.diperbaruiPada.toISOString(), diperbaruiOleh: r.diperbaruiOleh,
  };
}

function keTautan(r: Prisma.TautanKontakGetPayload<object>): TautanKontak {
  return {
    id: r.id, siswaId: r.siswaId, kodeHash: r.kodeHash, dibuatOleh: r.dibuatOleh, dibuatPada: r.dibuatPada.toISOString(),
    kedaluwarsaPada: r.kedaluwarsaPada.toISOString(), dicabutPada: iso(r.dicabutPada), jumlahPakai: r.jumlahPakai,
  };
}

function keNotif(r: Prisma.NotifikasiKeluarGetPayload<object>): NotifikasiKeluar {
  return {
    id: r.id, kunci: r.kunci, kanal: r.kanal, tujuan: r.tujuan, subjek: r.subjek, isi: r.isi, siswaId: r.siswaId, jenis: r.jenis,
    status: r.status, percobaan: r.percobaan, berikutnya: r.berikutnya.toISOString(), galatTerakhir: r.galatTerakhir,
    dibuatPada: r.dibuatPada.toISOString(), terkirimPada: iso(r.terkirimPada),
  };
}

const unik = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/**
 * Implementasi PostgreSQL. Aturan satu catatan per siswa per tanggal dijaga indeks unik
 * (siswa_id, tanggal): penulisan pertama membuat baris, penulisan bersamaan berikutnya jatuh ke
 * updateMany bersyarat "jam_masuk IS NULL" sehingga hanya satu yang berhasil.
 */
export function buatStorePrisma(db: PrismaClient): PrestaStore {
  return {
    async daftarKelas() {
      const rows = await db.kelas.findMany({ orderBy: { nama: "asc" } });
      return rows
        .map((r): Kelas => ({ id: r.id, nama: r.nama, waliUsername: r.waliUsername, aktif: r.aktif }))
        .sort((a, b) => a.nama.localeCompare(b.nama, "id", { numeric: true }));
    },
    async ambilKelas(id) {
      const r = await db.kelas.findUnique({ where: { id } }).catch(() => null);
      return r ? { id: r.id, nama: r.nama, waliUsername: r.waliUsername, aktif: r.aktif } : null;
    },
    async simpanKelas(k) {
      const data = { nama: k.nama, waliUsername: k.waliUsername, aktif: k.aktif };
      const r = k.id ? await db.kelas.update({ where: { id: k.id }, data }) : await db.kelas.create({ data });
      return { id: r.id, nama: r.nama, waliUsername: r.waliUsername, aktif: r.aktif };
    },

    async daftarSiswa(f = {}) {
      const cari = f.cari?.trim();
      const rows = await db.siswa.findMany({
        where: {
          ...(f.kelasId ? { kelasId: f.kelasId } : {}),
          ...(f.status ? { status: f.status } : {}),
          ...(f.ids ? { id: { in: [...f.ids] } } : {}),
          ...(cari ? { OR: [{ nama: { contains: cari, mode: "insensitive" } }, { nis: { contains: cari } }] } : {}),
        },
        orderBy: { nama: "asc" },
        take: 5000,
      });
      return rows.map(keSiswa);
    },
    async ambilSiswa(id) {
      const r = await db.siswa.findUnique({ where: { id } }).catch(() => null);
      return r ? keSiswa(r) : null;
    },
    async ambilSiswaNis(nis) {
      const r = await db.siswa.findUnique({ where: { nis } });
      return r ? keSiswa(r) : null;
    },
    async simpanSiswa(s) {
      const data = { nis: s.nis, nama: s.nama, jenisKelamin: s.jenisKelamin, status: s.status, kelasId: s.kelasId };
      const r = s.id ? await db.siswa.update({ where: { id: s.id }, data }) : await db.siswa.create({ data });
      return keSiswa(r);
    },
    async hapusSiswa(ids) {
      const uniq = [...new Set(ids)];
      if (!uniq.length) return 0;
      const r = await db.$transaction(async (tx) => {
        await tx.pengajuan.deleteMany({ where: { siswaId: { in: uniq } } });
        await tx.jejakPresensi.deleteMany({ where: { siswaId: { in: uniq } } });
        await tx.logPindai.deleteMany({ where: { siswaId: { in: uniq } } });
        return tx.siswa.deleteMany({ where: { id: { in: uniq } } });
      });
      return r.count;
    },

    async kartuDenganHash(hash) {
      const r = await db.kartuQr.findUnique({ where: { tokenHash: hash } });
      return r ? keKartu(r) : null;
    },
    async kartuAktif(siswaIds) {
      if (!siswaIds.length) return [];
      const rows = await db.kartuQr.findMany({ where: { siswaId: { in: [...siswaIds] }, dicabutPada: null } });
      return rows.map(keKartu);
    },
    async terbitkanKartu(i) {
      const pada = new Date(i.pada);
      const r = await db.$transaction(async (tx) => {
        await tx.kartuQr.updateMany({
          where: { siswaId: i.siswaId, dicabutPada: null },
          data: { dicabutPada: pada, alasanCabut: i.alasanGanti ?? "Diganti kartu baru" },
        });
        return tx.kartuQr.create({
          data: { siswaId: i.siswaId, tokenHash: i.tokenHash, tokenCipher: i.tokenCipher, dibuatOleh: i.oleh, dibuatPada: pada },
        });
      });
      return keKartu(r);
    },
    async cabutKartu(i) {
      const r = await db.kartuQr.updateMany({
        where: { siswaId: i.siswaId, dicabutPada: null },
        data: { dicabutPada: new Date(i.pada), alasanCabut: i.alasan },
      });
      return r.count;
    },

    async daftarJadwal() {
      const rows = await db.jadwalPresensi.findMany({ orderBy: { hari: "asc" } });
      const ada = new Map(rows.map((r) => [r.hari, r]));
      return JADWAL_BAWAAN.map((b): Jadwal => {
        const r = ada.get(b.hari);
        return r ? { hari: r.hari, aktif: r.aktif, masukMulai: r.masukMulai, batasMasuk: r.batasMasuk, pulangMulai: r.pulangMulai, pulangSelesai: r.pulangSelesai } : b;
      });
    },
    async simpanJadwal(list) {
      await db.$transaction(
        list.map((j) =>
          db.jadwalPresensi.upsert({
            where: { hari: j.hari },
            create: { ...j },
            update: { aktif: j.aktif, masukMulai: j.masukMulai, batasMasuk: j.batasMasuk, pulangMulai: j.pulangMulai, pulangSelesai: j.pulangSelesai },
          }),
        ),
      );
    },
    async ambilLibur(tanggal) {
      return db.hariLibur.findUnique({ where: { tanggal } });
    },
    async daftarLibur(dari, sampai) {
      return db.hariLibur.findMany({ where: { tanggal: { gte: dari, lte: sampai } }, orderBy: { tanggal: "asc" } });
    },
    async simpanLibur(l) {
      await db.hariLibur.upsert({ where: { tanggal: l.tanggal }, create: l, update: { keterangan: l.keterangan } });
    },
    async hapusLibur(tanggal) {
      await db.hariLibur.deleteMany({ where: { tanggal } });
    },
    async daftarTahunAjaran() {
      const rows = await db.tahunAjaran.findMany({ orderBy: { mulai: "desc" } });
      return rows.map((r) => ({ id: r.id, nama: r.nama, mulai: r.mulai, selesai: r.selesai, aktif: r.aktif }));
    },
    async simpanTahunAjaran(t) {
      const r = await db.$transaction(async (tx) => {
        if (t.aktif) await tx.tahunAjaran.updateMany({ where: { aktif: true, ...(t.id ? { NOT: { id: t.id } } : {}) }, data: { aktif: false } });
        const data = { nama: t.nama, mulai: t.mulai, selesai: t.selesai, aktif: t.aktif };
        return t.id ? tx.tahunAjaran.update({ where: { id: t.id }, data }) : tx.tahunAjaran.create({ data });
      });
      return { id: r.id, nama: r.nama, mulai: r.mulai, selesai: r.selesai, aktif: r.aktif };
    },

    async ambilPresensi(siswaId, tanggal) {
      const r = await db.presensi.findUnique({ where: { siswaId_tanggal: { siswaId, tanggal } } });
      return r ? keP(r) : null;
    },
    async daftarPresensi(f) {
      const rows = await db.presensi.findMany({
        where: { tanggal: { gte: f.dari, lte: f.sampai }, ...(f.siswaIds ? { siswaId: { in: [...f.siswaIds] } } : {}) },
      });
      return rows.map(keP);
    },
    async catatMasuk(i): Promise<HasilTulis> {
      const pada = new Date(i.pada);
      try {
        const r = await db.presensi.create({
          data: {
            siswaId: i.siswaId, tanggal: i.tanggal, kelasId: i.kelasId, status: "HADIR", terlambat: i.terlambat, menitTerlambat: i.menitTerlambat,
            jamMasuk: pada, sumberMasuk: i.sumber, catatan: i.catatan, dicatatOleh: i.oleh,
          },
        });
        return { hasil: "BARU", catatan: keP(r) };
      } catch (e) {
        if (!unik(e)) throw e;
      }
      const upd = await db.presensi.updateMany({
        where: { siswaId: i.siswaId, tanggal: i.tanggal, jamMasuk: null },
        data: {
          status: "HADIR", terlambat: i.terlambat, menitTerlambat: i.menitTerlambat, jamMasuk: pada, sumberMasuk: i.sumber, dicatatOleh: i.oleh,
          ...(i.catatan ? { catatan: i.catatan } : {}),
        },
      });
      const r = await db.presensi.findUniqueOrThrow({ where: { siswaId_tanggal: { siswaId: i.siswaId, tanggal: i.tanggal } } });
      return { hasil: upd.count === 1 ? "DIPERBARUI" : "SUDAH", catatan: keP(r) };
    },
    async catatPulang(i): Promise<HasilTulis> {
      const pada = new Date(i.pada);
      try {
        const r = await db.presensi.create({
          data: { siswaId: i.siswaId, tanggal: i.tanggal, kelasId: i.kelasId, status: "HADIR", jamPulang: pada, sumberPulang: i.sumber, catatan: i.catatan, dicatatOleh: i.oleh },
        });
        return { hasil: "BARU", catatan: keP(r) };
      } catch (e) {
        if (!unik(e)) throw e;
      }
      const upd = await db.presensi.updateMany({
        where: { siswaId: i.siswaId, tanggal: i.tanggal, jamPulang: null },
        data: { jamPulang: pada, sumberPulang: i.sumber },
      });
      const r = await db.presensi.findUniqueOrThrow({ where: { siswaId_tanggal: { siswaId: i.siswaId, tanggal: i.tanggal } } });
      return { hasil: upd.count === 1 ? "DIPERBARUI" : "SUDAH", catatan: keP(r) };
    },
    async aturStatus(i) {
      return db.$transaction(async (tx) => {
        const lama = await tx.presensi.findUnique({ where: { siswaId_tanggal: { siswaId: i.siswaId, tanggal: i.tanggal } } });
        const bukanHadir = i.status !== "HADIR";
        const baru = await tx.presensi.upsert({
          where: { siswaId_tanggal: { siswaId: i.siswaId, tanggal: i.tanggal } },
          create: { siswaId: i.siswaId, tanggal: i.tanggal, kelasId: i.kelasId, status: i.status, sumberMasuk: i.sumber, catatan: i.catatan, dicatatOleh: i.oleh },
          update: {
            status: i.status,
            dicatatOleh: i.oleh,
            ...(bukanHadir ? { terlambat: false, menitTerlambat: 0 } : {}),
            ...(i.catatan ? { catatan: i.catatan } : {}),
          },
        });
        return { sebelum: lama ? keP(lama) : null, sesudah: keP(baru) };
      });
    },

    async ambilFinalisasi(kelasId, tanggal) {
      const r = await db.finalisasiKelas.findUnique({ where: { kelasId_tanggal: { kelasId, tanggal } } });
      return r ? keFinal(r) : null;
    },
    async daftarFinalisasi(dari, sampai) {
      const rows = await db.finalisasiKelas.findMany({ where: { tanggal: { gte: dari, lte: sampai } } });
      return rows.map(keFinal);
    },
    async finalisasiKelas(i) {
      try {
        return await db.$transaction(async (tx) => {
          const f = await tx.finalisasiKelas.create({
            data: { kelasId: i.kelasId, tanggal: i.tanggal, oleh: i.oleh, olehNama: i.olehNama, pada: new Date(i.pada), jumlahTanpaKeterangan: 0 },
          });
          const ada = await tx.presensi.findMany({ where: { tanggal: i.tanggal, siswaId: { in: [...i.siswaIds] } }, select: { siswaId: true } });
          const sudah = new Set(ada.map((a) => a.siswaId));
          const dibuat = i.siswaIds.filter((id) => !sudah.has(id));
          if (dibuat.length) {
            await tx.presensi.createMany({
              data: dibuat.map((siswaId) => ({
                siswaId, tanggal: i.tanggal, kelasId: i.kelasId, status: "TANPA_KETERANGAN" as const, sumberMasuk: "FINALISASI" as const, dicatatOleh: i.oleh,
              })),
              skipDuplicates: true,
            });
          }
          const akhir = await tx.finalisasiKelas.update({
            where: { kelasId_tanggal: { kelasId: f.kelasId, tanggal: f.tanggal } },
            data: { jumlahTanpaKeterangan: dibuat.length },
          });
          return { finalisasi: keFinal(akhir), dibuat };
        });
      } catch (e) {
        if (unik(e)) return null;
        throw e;
      }
    },

    async buatPengajuan(p) {
      const r = await db.pengajuan.create({ data: { ...p, diajukanPada: new Date(p.diajukanPada) } });
      return kePengajuan(r);
    },
    async ambilPengajuan(id) {
      const r = await db.pengajuan.findUnique({ where: { id } }).catch(() => null);
      return r ? kePengajuan(r) : null;
    },
    async daftarPengajuan(f = {}) {
      const rows = await db.pengajuan.findMany({
        where: {
          ...(f.status ? { status: f.status } : {}),
          ...(f.kelasIds ? { kelasId: { in: [...f.kelasIds] } } : {}),
          ...(f.tanggal ? { tanggal: f.tanggal } : {}),
          ...(f.siswaId ? { siswaId: f.siswaId } : {}),
        },
        orderBy: { diajukanPada: "desc" },
        take: f.batas ?? 200,
      });
      return rows.map(kePengajuan);
    },
    async putuskanPengajuan(i) {
      const upd = await db.pengajuan.updateMany({
        where: { id: i.id, status: "DIAJUKAN" },
        data: { status: i.status, diputuskanOleh: i.oleh, diputuskanOlehNama: i.olehNama, diputuskanPada: new Date(i.pada), catatanPutusan: i.catatan },
      });
      if (upd.count !== 1) return null;
      const r = await db.pengajuan.findUniqueOrThrow({ where: { id: i.id } });
      return kePengajuan(r);
    },

    async tambahJejak(j) {
      await db.jejakPresensi.create({ data: { ...j, pada: new Date(j.pada) } });
    },
    async daftarJejak(f) {
      const rows = await db.jejakPresensi.findMany({
        where: { ...(f.siswaId ? { siswaId: f.siswaId } : {}), ...(f.tanggal ? { tanggal: f.tanggal } : {}) },
        orderBy: { pada: "desc" },
        take: f.batas ?? 100,
      });
      return rows.map((r): Jejak => ({ ...r, pada: r.pada.toISOString() }));
    },

    async tambahLogPindai(l) {
      await db.logPindai.create({ data: { ...l, pada: new Date(l.pada) } });
    },
    async daftarLogPindai(f) {
      const rows = await db.logPindai.findMany({ where: { tanggal: f.tanggal }, orderBy: { pada: "desc" }, take: f.batas });
      return rows.map((r): LogPindai => ({ ...r, sesi: r.sesi === "PULANG" ? "PULANG" : "MASUK", pada: r.pada.toISOString() }));
    },

    async ambilPetugas(username) {
      return db.petugas.findUnique({ where: { username: username.toLowerCase() } });
    },
    async daftarPetugas() {
      return db.petugas.findMany({ orderBy: { nama: "asc" } });
    },
    async simpanPetugas(p: Petugas) {
      const username = p.username.toLowerCase();
      await db.petugas.upsert({ where: { username }, create: { ...p, username }, update: { ...p, username } });
    },

    async ambilOutbox(periode) {
      const r = await db.outboxLaporan.findUnique({ where: { periode } });
      return r ? keOutbox(r) : null;
    },
    async simpanOutbox(o) {
      const data = {
        versi: o.versi,
        payload: o.payload as Prisma.InputJsonValue,
        status: o.status,
        percobaan: o.percobaan,
        berikutnya: new Date(o.berikutnya),
        galatTerakhir: o.galatTerakhir,
        terkirimPada: o.terkirimPada ? new Date(o.terkirimPada) : null,
      };
      const r = await db.outboxLaporan.upsert({ where: { periode: o.periode }, create: { periode: o.periode, ...data }, update: data });
      return keOutbox(r);
    },
    async daftarOutboxSiap(pada, batas) {
      const rows = await db.outboxLaporan.findMany({
        where: { status: { not: "TERKIRIM" }, berikutnya: { lte: new Date(pada) } },
        orderBy: { berikutnya: "asc" },
        take: batas,
      });
      return rows.map(keOutbox);
    },

    async daftarKontak(siswaIds) {
      if (!siswaIds.length) return [];
      const rows = await db.kontakOrangTua.findMany({ where: { siswaId: { in: [...siswaIds] } }, orderBy: { dibuatPada: "asc" } });
      return rows.map(keKontak);
    },
    async ambilKontak(id) {
      const r = await db.kontakOrangTua.findUnique({ where: { id } }).catch(() => null);
      return r ? keKontak(r) : null;
    },
    async simpanKontak(k) {
      const data = {
        nama: k.nama, hubungan: k.hubungan, noWa: k.noWa, email: k.email, kirimWa: k.kirimWa, kirimEmail: k.kirimEmail,
        sumber: k.sumber, persetujuanPada: k.persetujuanPada ? new Date(k.persetujuanPada) : null, diperbaruiOleh: k.diperbaruiOleh,
      };
      const r = k.id
        ? await db.kontakOrangTua.update({ where: { id: k.id }, data })
        : await db.kontakOrangTua.create({ data: { ...data, siswaId: k.siswaId } });
      return keKontak(r);
    },
    async hapusKontak(id) {
      await db.kontakOrangTua.deleteMany({ where: { id } });
    },

    async simpanTautan(t) {
      const data = {
        siswaId: t.siswaId, kodeHash: t.kodeHash, dibuatOleh: t.dibuatOleh, dibuatPada: new Date(t.dibuatPada),
        kedaluwarsaPada: new Date(t.kedaluwarsaPada), dicabutPada: t.dicabutPada ? new Date(t.dicabutPada) : null, jumlahPakai: t.jumlahPakai,
      };
      const r = t.id ? await db.tautanKontak.update({ where: { id: t.id }, data }) : await db.tautanKontak.create({ data });
      return keTautan(r);
    },
    async tautanDenganHash(kodeHash) {
      const r = await db.tautanKontak.findUnique({ where: { kodeHash } });
      return r ? keTautan(r) : null;
    },
    async pakaiTautan(id, pada, maksPakai) {
      const r = await db.tautanKontak.updateMany({
        where: { id, dicabutPada: null, kedaluwarsaPada: { gt: new Date(pada) }, jumlahPakai: { lt: maksPakai } },
        data: { jumlahPakai: { increment: 1 } },
      });
      return r.count === 1;
    },
    async cabutTautanSiswa(siswaId, pada) {
      const r = await db.tautanKontak.updateMany({ where: { siswaId, dicabutPada: null }, data: { dicabutPada: new Date(pada) } });
      return r.count;
    },
    async daftarTautanAktif(siswaId, pada) {
      const rows = await db.tautanKontak.findMany({ where: { siswaId, dicabutPada: null, kedaluwarsaPada: { gt: new Date(pada) } }, orderBy: { dibuatPada: "desc" } });
      return rows.map(keTautan);
    },

    async antreNotifikasi(n) {
      try {
        await db.notifikasiKeluar.create({
          data: {
            kunci: n.kunci, kanal: n.kanal, tujuan: n.tujuan, subjek: n.subjek, isi: n.isi, siswaId: n.siswaId, jenis: n.jenis,
            status: n.status, percobaan: n.percobaan, berikutnya: new Date(n.berikutnya), galatTerakhir: n.galatTerakhir,
            dibuatPada: new Date(n.dibuatPada), terkirimPada: n.terkirimPada ? new Date(n.terkirimPada) : null,
          },
        });
        return true;
      } catch (e) {
        if (unik(e)) return false;
        throw e;
      }
    },
    async daftarNotifikasiSiap(pada, batas) {
      const rows = await db.notifikasiKeluar.findMany({ where: { status: "MENUNGGU", berikutnya: { lte: new Date(pada) } }, orderBy: { dibuatPada: "asc" }, take: batas });
      return rows.map(keNotif);
    },
    async perbaruiNotifikasi(id, ubah) {
      await db.notifikasiKeluar.update({
        where: { id },
        data: {
          ...(ubah.status ? { status: ubah.status } : {}),
          ...(ubah.percobaan !== undefined ? { percobaan: ubah.percobaan } : {}),
          ...(ubah.berikutnya ? { berikutnya: new Date(ubah.berikutnya) } : {}),
          ...(ubah.galatTerakhir !== undefined ? { galatTerakhir: ubah.galatTerakhir } : {}),
          ...(ubah.terkirimPada !== undefined ? { terkirimPada: ubah.terkirimPada ? new Date(ubah.terkirimPada) : null } : {}),
        },
      });
    },
    async daftarNotifikasiTerbaru(batas) {
      const rows = await db.notifikasiKeluar.findMany({ orderBy: { dibuatPada: "desc" }, take: batas });
      return rows.map(keNotif);
    },
    async hitungNotifikasi(sejak) {
      const rows = await db.notifikasiKeluar.groupBy({ by: ["status"], where: { dibuatPada: { gte: new Date(sejak) } }, _count: { _all: true } });
      const out = { MENUNGGU: 0, TERKIRIM: 0, GAGAL: 0 };
      for (const r of rows) out[r.status] = r._count._all;
      return out;
    },

    async ambilPengaturan<T>(kunci: string) {
      const r = await db.pengaturan.findUnique({ where: { kunci } });
      return r ? (r.nilai as T) : null;
    },
    async simpanPengaturan(kunci, nilai) {
      const v = nilai as Prisma.InputJsonValue;
      await db.pengaturan.upsert({ where: { kunci }, create: { kunci, nilai: v }, update: { nilai: v } });
    },
  };
}
