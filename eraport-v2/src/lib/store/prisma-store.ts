/**
 * Store PostgreSQL lewat Prisma. Belum pernah dijalankan ke database sungguhan di lingkungan pembuatan
 * (npm/registry tidak tersedia); wajib diuji dengan `npm run db:migrate` + uji integrasi sebelum produksi.
 */
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { Aktor, Peran } from "@/domain/akses";
import type { BalasanFeedback, FeedbackUtas, RiwayatFeedback } from "@/domain/feedback";
import type { Agenda } from "@/domain/kalender";
import type { Ambang, Nilai } from "@/domain/nilai";
import type { Notifikasi } from "@/domain/notifikasi";
import type { FeedbackRapor, RaporKelas } from "@/domain/rapor";
import type { RiwayatTindakLanjut, TindakLanjut } from "@/domain/tindak-lanjut";
import type { CatatanUjian, Ujian } from "@/domain/ujian";
import { pecahNamaKelas } from "@/lib/impor/eraport-lama";
import type {
  ErapStore,
  Guru,
  HasilSinkronSiswa,
  Kelas,
  Mapel,
  Pengampu,
  Periode,
  PerubahanNilai,
  RiwayatNilai,
  RiwayatPenugasan,
  RiwayatPerpindahanSiswa,
  SinkronSiswaItem,
  Siswa,
  Wali,
} from "./types";

type Dec = { toNumber(): number } | number | null;
const angka = (d: Dec): number | null => (d === null ? null : typeof d === "number" ? d : d.toNumber());
const iso = (d: Date) => d.toISOString();

export class PrismaStore implements ErapStore {
  readonly jenis = "prisma" as const;
  constructor(private readonly db: PrismaClient) {}

  private async naikkanVersi(tx: Pick<PrismaClient, "versiData"> = this.db) {
    await tx.versiData.upsert({ where: { id: 1 }, create: { id: 1, versi: 2 }, update: { versi: { increment: 1 } } });
  }

  async versiData() {
    return (await this.db.versiData.findUnique({ where: { id: 1 } }))?.versi ?? 1;
  }

  async daftarPeriode(): Promise<Periode[]> {
    return this.db.periode.findMany({ orderBy: [{ tahunAjaran: "asc" }, { semester: "asc" }] });
  }
  async daftarKelas(): Promise<Kelas[]> {
    return (await this.db.kelas.findMany({ orderBy: { nama: "asc" } })).map(({ id, nama, tingkat, program }) => ({ id, nama, tingkat, program }));
  }
  async daftarGuru(): Promise<Guru[]> {
    return (await this.db.guru.findMany({ orderBy: { nama: "asc" } })).map(({ id, nip, username, nama }) => ({ id, nip, username, nama }));
  }
  async daftarMapel(): Promise<Mapel[]> {
    return (await this.db.mapel.findMany({ orderBy: [{ urutan: "asc" }, { nama: "asc" }] })).map((m) => ({
      id: m.id, kode: m.kode, nama: m.nama, kelompok: m.kelompok, wajib: m.wajib, wajibTerkonfirmasi: m.wajibTerkonfirmasi, urutan: m.urutan,
    }));
  }
  async daftarSiswa(): Promise<Siswa[]> {
    return (await this.db.siswa.findMany()).map(({ id, nis, nisn, nama, kelasId, status }) => ({ id, nis, nisn, nama, kelasId, status }));
  }
  async siswaByNis(nis: string) {
    const s = await this.db.siswa.findFirst({ where: { nis: { equals: nis.trim(), mode: "insensitive" } } });
    return s ? { id: s.id, nis: s.nis, nisn: s.nisn, nama: s.nama, kelasId: s.kelasId, status: s.status } : null;
  }
  async guruByIdentitas(id: string) {
    const k = id.trim();
    if (!k) return null;
    const g = await this.db.guru.findFirst({
      where: { OR: [{ nip: { equals: k, mode: "insensitive" } }, { username: { equals: k, mode: "insensitive" } }] },
    });
    return g ? { id: g.id, nip: g.nip, username: g.username, nama: g.nama } : null;
  }
  async daftarPengampu(periodeId: string): Promise<Pengampu[]> {
    return (await this.db.pengampu.findMany({ where: { periodeId } })).map((p) => ({
      periodeId: p.periodeId,
      mapelId: p.mapelId,
      kelasId: p.kelasId,
      guruId: p.guruId,
      ditetapkanOleh: p.ditetapkanOleh,
      ditetapkanPada: p.ditetapkanPada ? iso(p.ditetapkanPada) : null,
    }));
  }
  async daftarWali(periodeId: string): Promise<Wali[]> {
    return (await this.db.wali.findMany({ where: { periodeId } })).map((w) => ({
      periodeId: w.periodeId,
      kelasId: w.kelasId,
      guruId: w.guruId,
      ditetapkanOleh: w.ditetapkanOleh,
      ditetapkanPada: w.ditetapkanPada ? iso(w.ditetapkanPada) : null,
    }));
  }

  async daftarAmbang(periodeId: string): Promise<Ambang[]> {
    return (await this.db.ambang.findMany({ where: { periodeId } })).map((a) => ({
      periodeId: a.periodeId, mapelId: a.mapelId, istilah: a.istilah, nilai: angka(a.nilai) ?? 0, sumber: a.sumber,
    }));
  }
  async simpanAmbang(a: Ambang, oleh: string) {
    await this.db.$transaction(async (tx) => {
      await tx.ambang.upsert({
        where: { periodeId_mapelId: { periodeId: a.periodeId, mapelId: a.mapelId } },
        create: { ...a, ditetapkanOleh: oleh },
        update: { istilah: a.istilah, nilai: a.nilai, sumber: a.sumber, ditetapkanOleh: oleh, ditetapkanPada: new Date() },
      });
      await this.naikkanVersi(tx);
    });
  }

  async daftarNilai(periodeId: string): Promise<Nilai[]> {
    return (await this.db.nilai.findMany({ where: { periodeId } })).map((n) => ({
      periodeId: n.periodeId, siswaId: n.siswaId, mapelId: n.mapelId, nilaiAkhir: angka(n.nilaiAkhir), status: n.status,
      diperbaruiOleh: n.diperbaruiOleh, diperbaruiPada: iso(n.diperbaruiPada),
    }));
  }
  async simpanNilai(periodeId: string, mapelId: string, perubahan: readonly PerubahanNilai[], oleh: { sub: string; nama: string }, pada: string) {
    return this.db.$transaction(async (tx) => {
      const lama = await tx.nilai.findMany({ where: { periodeId, mapelId, siswaId: { in: perubahan.map((p) => p.siswaId) } } });
      const petaLama = new Map(lama.map((n) => [n.siswaId, n]));
      let berubah = 0;
      for (const p of perubahan) {
        const l = petaLama.get(p.siswaId);
        if (l && angka(l.nilaiAkhir) === p.nilaiAkhir && l.status === p.status) continue;
        await tx.nilai.upsert({
          where: { periodeId_siswaId_mapelId: { periodeId, siswaId: p.siswaId, mapelId } },
          create: { periodeId, siswaId: p.siswaId, mapelId, nilaiAkhir: p.nilaiAkhir, status: p.status, diperbaruiOleh: oleh.nama, diperbaruiPada: new Date(pada) },
          update: { nilaiAkhir: p.nilaiAkhir, status: p.status, diperbaruiOleh: oleh.nama, diperbaruiPada: new Date(pada) },
        });
        await tx.riwayatNilai.create({
          data: {
            periodeId, siswaId: p.siswaId, mapelId, nilaiLama: l ? angka(l.nilaiAkhir) : null, nilaiBaru: p.nilaiAkhir,
            statusLama: l?.status ?? null, statusBaru: p.status, oleh: oleh.sub, olehNama: oleh.nama, pada: new Date(pada),
          },
        });
        berubah++;
      }
      if (berubah) await this.naikkanVersi(tx);
      return berubah;
    });
  }
  async riwayatNilai(periodeId: string, mapelId: string, siswaIds: readonly string[]): Promise<RiwayatNilai[]> {
    return (await this.db.riwayatNilai.findMany({ where: { periodeId, mapelId, siswaId: { in: [...siswaIds] } }, orderBy: { pada: "desc" }, take: 200 })).map((r) => ({
      id: r.id, periodeId: r.periodeId, siswaId: r.siswaId, mapelId: r.mapelId, nilaiLama: angka(r.nilaiLama), nilaiBaru: angka(r.nilaiBaru),
      statusLama: r.statusLama, statusBaru: r.statusBaru, oleh: r.oleh, olehNama: r.olehNama, pada: iso(r.pada),
    }));
  }

  async daftarUjian(periodeId: string): Promise<Ujian[]> {
    return this.db.ujian.findMany({ where: { periodeId }, orderBy: { tanggal: "asc" } });
  }
  async daftarCatatanUjian(periodeId: string): Promise<CatatanUjian[]> {
    const ujian = await this.db.ujian.findMany({ where: { periodeId }, select: { id: true } });
    return (await this.db.catatanUjian.findMany({ where: { ujianId: { in: ujian.map((u) => u.id) } } })).map((c) => ({
      ...c, dicatatPada: iso(c.dicatatPada), diperbaruiPada: iso(c.diperbaruiPada),
    }));
  }
  async simpanCatatanUjian(c: CatatanUjian) {
    await this.db.$transaction(async (tx) => {
      const data = { ...c, dicatatPada: new Date(c.dicatatPada), diperbaruiPada: new Date(c.diperbaruiPada) };
      await tx.catatanUjian.upsert({ where: { id: c.id }, create: data, update: { status: c.status, alasan: c.alasan, diperbaruiPada: data.diperbaruiPada } });
      await this.naikkanVersi(tx);
    });
  }

  private tl(t: { dibuatPada: Date; diperbaruiPada: Date } & Omit<TindakLanjut, "dibuatPada" | "diperbaruiPada">): TindakLanjut {
    return { ...t, dibuatPada: iso(t.dibuatPada), diperbaruiPada: iso(t.diperbaruiPada) };
  }
  async daftarTindakLanjut(periodeId: string) {
    return (await this.db.tindakLanjut.findMany({ where: { periodeId }, orderBy: { diperbaruiPada: "desc" } })).map((t) => this.tl(t));
  }
  async ambilTindakLanjut(id: string) {
    const t = await this.db.tindakLanjut.findUnique({ where: { id } });
    return t ? this.tl(t) : null;
  }
  async simpanTindakLanjut(t: TindakLanjut, r: RiwayatTindakLanjut) {
    await this.db.$transaction(async (tx) => {
      const data = { ...t, dibuatPada: new Date(t.dibuatPada), diperbaruiPada: new Date(t.diperbaruiPada) };
      await tx.tindakLanjut.upsert({ where: { id: t.id }, create: data, update: data });
      await tx.riwayatTindakLanjut.create({ data: { ...r, id: r.id || randomUUID(), pada: new Date(r.pada) } });
      await this.naikkanVersi(tx);
    });
  }
  async riwayatTindakLanjut(id: string): Promise<RiwayatTindakLanjut[]> {
    return (await this.db.riwayatTindakLanjut.findMany({ where: { tindakLanjutId: id }, orderBy: { pada: "asc" } })).map((r) => ({ ...r, pada: iso(r.pada) }));
  }

  async daftarAgenda(): Promise<Agenda[]> {
    return this.db.agenda.findMany({ orderBy: { mulai: "asc" } });
  }
  async simpanAgenda(a: Agenda): Promise<void> {
    await this.db.$transaction(async (tx) => {
      await tx.agenda.upsert({
        where: { id: a.id },
        create: {
          id: a.id,
          periodeId: a.periodeId,
          judul: a.judul,
          kategori: a.kategori,
          mulai: a.mulai,
          selesai: a.selesai,
          keterangan: a.keterangan,
          dibatalkan: a.dibatalkan,
          sumber: a.sumber,
        },
        update: {
          judul: a.judul,
          kategori: a.kategori,
          mulai: a.mulai,
          selesai: a.selesai,
          keterangan: a.keterangan,
          dibatalkan: a.dibatalkan,
          sumber: a.sumber,
        },
      });
      await this.naikkanVersi(tx);
    });
  }
  async hapusAgenda(id: string): Promise<boolean> {
    return this.db.$transaction(async (tx) => {
      const res = await tx.agenda.deleteMany({ where: { id } });
      if (res.count > 0) await this.naikkanVersi(tx);
      return res.count > 0;
    });
  }

  async daftarRaporKelas(periodeId: string): Promise<RaporKelas[]> {
    return (await this.db.raporKelas.findMany({ where: { periodeId } })).map((r) => ({ ...r, diperbaruiPada: iso(r.diperbaruiPada) }));
  }
  async daftarAnggotaRapor(periodeId: string, siswaId?: string) {
    return this.db.anggotaRapor.findMany({ where: { periodeId, siswaId } });
  }
  async simpanRaporKelas(r: RaporKelas, f: FeedbackRapor, siswaIds: readonly string[] = []) {
    await this.db.$transaction(async (tx) => {
      await tx.raporKelas.upsert({
        where: { periodeId_kelasId: { periodeId: r.periodeId, kelasId: r.kelasId } },
        create: { ...r, diperbaruiPada: new Date(r.diperbaruiPada) },
        update: { status: r.status, diperbaruiPada: new Date(r.diperbaruiPada) },
      });
      if (r.status === "TERBIT" && siswaIds.length) {
        await tx.anggotaRapor.createMany({
          data: siswaIds.map((siswaId) => ({ periodeId: r.periodeId, kelasId: r.kelasId, siswaId })),
        });
      }
      await tx.feedbackRapor.create({ data: { ...f, pada: new Date(f.pada) } });
      await this.naikkanVersi(tx);
    });
  }
  async daftarFeedbackRapor(periodeId: string): Promise<FeedbackRapor[]> {
    return (await this.db.feedbackRapor.findMany({ where: { periodeId }, orderBy: { pada: "asc" } })).map((f) => ({ ...f, pada: iso(f.pada) }));
  }

  private fb(u: {
    id: string; periodeId: string; kelasId: string | null; mapelId: string | null;
    kategori: FeedbackUtas["kategori"]; subjek: string; pengirimSub: string; pengirimNama: string;
    pengirimPeran: string; pengirimGuruId: string | null; penerimaPeran: string; penerimaGuruId: string | null;
    status: FeedbackUtas["status"]; dibuatPada: Date; diperbaruiPada: Date;
  }): FeedbackUtas {
    return {
      id: u.id,
      periodeId: u.periodeId,
      kelasId: u.kelasId,
      mapelId: u.mapelId,
      kategori: u.kategori,
      subjek: u.subjek,
      pengirimSub: u.pengirimSub,
      pengirimNama: u.pengirimNama,
      pengirimPeran: u.pengirimPeran as Peran,
      pengirimGuruId: u.pengirimGuruId,
      penerimaPeran: (u.penerimaPeran === "KEPALA_SEKOLAH" ? "KEPALA_SEKOLAH" : "GURU"),
      penerimaGuruId: u.penerimaGuruId,
      status: u.status,
      dibuatPada: iso(u.dibuatPada),
      diperbaruiPada: iso(u.diperbaruiPada),
    };
  }
  async daftarFeedback(periodeId: string): Promise<FeedbackUtas[]> {
    return (await this.db.feedbackUtas.findMany({ where: { periodeId }, orderBy: { diperbaruiPada: "desc" } })).map((u) => this.fb(u));
  }
  async ambilFeedback(id: string): Promise<FeedbackUtas | null> {
    const u = await this.db.feedbackUtas.findUnique({ where: { id } });
    return u ? this.fb(u) : null;
  }
  async simpanFeedback(utas: FeedbackUtas, balasan: BalasanFeedback, riwayat: RiwayatFeedback) {
    await this.db.$transaction(async (tx) => {
      await tx.feedbackUtas.create({
        data: { ...utas, dibuatPada: new Date(utas.dibuatPada), diperbaruiPada: new Date(utas.diperbaruiPada) },
      });
      await tx.balasanFeedback.create({ data: { ...balasan, pada: new Date(balasan.pada) } });
      await tx.riwayatFeedback.create({ data: { ...riwayat, pada: new Date(riwayat.pada) } });
      await this.naikkanVersi(tx);
    });
  }
  async tambahBalasanFeedback(utas: FeedbackUtas, balasan: BalasanFeedback | null, riwayat: RiwayatFeedback) {
    await this.db.$transaction(async (tx) => {
      await tx.feedbackUtas.update({
        where: { id: utas.id },
        data: { status: utas.status, diperbaruiPada: new Date(utas.diperbaruiPada) },
      });
      if (balasan) await tx.balasanFeedback.create({ data: { ...balasan, pada: new Date(balasan.pada) } });
      await tx.riwayatFeedback.create({ data: { ...riwayat, pada: new Date(riwayat.pada) } });
      await this.naikkanVersi(tx);
    });
  }
  async daftarBalasanFeedback(feedbackId: string): Promise<BalasanFeedback[]> {
    return (await this.db.balasanFeedback.findMany({ where: { feedbackId }, orderBy: { pada: "asc" } })).map((b) => ({
      ...b,
      olehPeran: b.olehPeran as Peran,
      pada: iso(b.pada),
    }));
  }
  async riwayatFeedback(feedbackId: string): Promise<RiwayatFeedback[]> {
    return (await this.db.riwayatFeedback.findMany({ where: { feedbackId }, orderBy: { pada: "asc" } })).map((r) => ({
      ...r,
      olehPeran: r.olehPeran as Peran,
      pada: iso(r.pada),
    }));
  }

  async daftarNotifikasi(a?: Aktor): Promise<Notifikasi[]> {
    // Ambil semua kandidat milik aktor. Layanan memeriksa urutan prioritas penerima.
    const where = a ? {
      OR: [
        { penerimaSub: a.sub },
        { penerimaPeran: a.peran },
        ...(a.siswaId ? [{ penerimaSiswaId: a.siswaId }] : []),
        ...(a.guruId ? [{ penerimaGuruId: a.guruId }] : []),
      ],
    } : undefined;
    return (await this.db.notifikasi.findMany({ where, orderBy: [{ dibuatPada: "desc" }, { id: "desc" }] })).map((n) => ({
      ...n,
      penerimaPeran: (n.penerimaPeran as Peran | null) ?? null,
      dibacaPada: n.dibacaPada ? iso(n.dibacaPada) : null,
      dibuatPada: iso(n.dibuatPada),
    }));
  }
  async tambahNotifikasi(items: readonly Notifikasi[]): Promise<number> {
    if (!items.length) return 0;
    const res = await this.db.notifikasi.createMany({
      data: items.map((n) => ({
        ...n,
        dibacaPada: n.dibacaPada ? new Date(n.dibacaPada) : null,
        dibuatPada: new Date(n.dibuatPada),
      })),
      skipDuplicates: true,
    });
    if (res.count > 0) await this.naikkanVersi();
    return res.count;
  }
  async tandaiNotifikasiDibaca(ids: readonly string[], pada: string): Promise<number> {
    if (!ids.length) return 0;
    const res = await this.db.notifikasi.updateMany({
      where: { id: { in: [...ids] }, dibacaPada: null },
      data: { dibacaPada: new Date(pada) },
    });
    if (res.count > 0) await this.naikkanVersi();
    return res.count;
  }

  async daftarJadwal(periodeId?: string) {
    const rows = await this.db.jadwalPelajaran.findMany({
      where: periodeId ? { periodeId } : undefined,
      orderBy: [{ kelasNama: "asc" }, { jamMulai: "asc" }],
    });
    return rows.map((r) => ({
      id: r.id,
      periodeId: r.periodeId,
      kelasNama: r.kelasNama,
      hari: r.hari,
      jamMulai: r.jamMulai,
      jamSelesai: r.jamSelesai,
      mapelNama: r.mapelNama,
      guruNama: r.guruNama,
      ruang: r.ruang,
      diunggahOleh: r.diunggahOleh,
      dibuatPada: r.dibuatPada.toISOString(),
    }));
  }
  async simpanJadwal(items: readonly import("./types").JadwalPelajaran[]): Promise<number> {
    if (!items.length) return 0;
    const res = await this.db.jadwalPelajaran.createMany({
      data: items.map((j) => ({
        id: j.id,
        periodeId: j.periodeId,
        kelasNama: j.kelasNama,
        hari: j.hari,
        jamMulai: j.jamMulai,
        jamSelesai: j.jamSelesai,
        mapelNama: j.mapelNama,
        guruNama: j.guruNama,
        ruang: j.ruang,
        diunggahOleh: j.diunggahOleh,
        dibuatPada: new Date(j.dibuatPada),
      })),
      skipDuplicates: true,
    });
    if (res.count > 0) await this.naikkanVersi();
    return res.count;
  }
  async ubahJadwal(item: import("./types").JadwalPelajaran): Promise<boolean> {
    const res = await this.db.jadwalPelajaran.updateMany({
      where: { id: item.id },
      data: {
        kelasNama: item.kelasNama,
        hari: item.hari,
        jamMulai: item.jamMulai,
        jamSelesai: item.jamSelesai,
        mapelNama: item.mapelNama,
        guruNama: item.guruNama,
        ruang: item.ruang,
      },
    });
    if (res.count > 0) await this.naikkanVersi();
    return res.count > 0;
  }
  async hapusJadwal(id: string): Promise<boolean> {
    const res = await this.db.jadwalPelajaran.deleteMany({ where: { id } });
    if (res.count > 0) await this.naikkanVersi();
    return res.count > 0;
  }

  async simpanPeriode(p: Periode): Promise<void> {
    await this.db.$transaction(async (tx) => {
      if (p.aktif) {
        await tx.periode.updateMany({ where: { id: { not: p.id } }, data: { aktif: false } });
      }
      await tx.periode.upsert({
        where: { id: p.id },
        create: { ...p },
        update: { tahunAjaran: p.tahunAjaran, semester: p.semester, aktif: p.aktif, mulai: p.mulai, selesai: p.selesai },
      });
      await this.naikkanVersi(tx);
    });
  }

  async simpanKelas(k: Omit<Kelas, "id"> & { id?: string }): Promise<Kelas> {
    return this.db.$transaction(async (tx) => {
      const row = k.id
        ? await tx.kelas.update({ where: { id: k.id }, data: { nama: k.nama, tingkat: k.tingkat, program: k.program } })
        : await tx.kelas.create({ data: { nama: k.nama, tingkat: k.tingkat, program: k.program } });
      await this.naikkanVersi(tx);
      return { id: row.id, nama: row.nama, tingkat: row.tingkat, program: row.program };
    });
  }

  async ubahStatusSiswa(siswaId: string, status: Siswa["status"]): Promise<Siswa | null> {
    return this.db.$transaction(async (tx) => {
      const lama = await tx.siswa.findUnique({ where: { id: siswaId } });
      if (!lama) return null;
      const updated = await tx.siswa.update({
        where: { id: siswaId },
        data: { status },
      });
      if (lama.status !== status) await this.naikkanVersi(tx);
      return {
        id: updated.id,
        nis: updated.nis,
        nisn: updated.nisn,
        nama: updated.nama,
        kelasId: updated.kelasId,
        status: updated.status,
      };
    });
  }

  async pindahSiswaKelas(input: {
    periodeId: string;
    siswaId: string;
    keKelasId: string;
    alasan: string;
    olehSub: string;
    olehNama: string;
    pada: string;
  }): Promise<RiwayatPerpindahanSiswa> {
    return this.db.$transaction(async (tx) => {
      const lama = await tx.siswa.findUnique({ where: { id: input.siswaId } });
      if (!lama) throw new Error("Siswa tidak ditemukan.");
      await tx.siswa.update({ where: { id: input.siswaId }, data: { kelasId: input.keKelasId } });
      const id = randomUUID();
      await tx.riwayatPerpindahanSiswa.create({
        data: {
          id,
          periodeId: input.periodeId,
          siswaId: input.siswaId,
          dariKelasId: lama.kelasId,
          keKelasId: input.keKelasId,
          alasan: input.alasan,
          olehSub: input.olehSub,
          olehNama: input.olehNama,
          pada: new Date(input.pada),
        },
      });
      await this.naikkanVersi(tx);
      return {
        id,
        periodeId: input.periodeId,
        siswaId: input.siswaId,
        dariKelasId: lama.kelasId,
        keKelasId: input.keKelasId,
        alasan: input.alasan,
        olehSub: input.olehSub,
        olehNama: input.olehNama,
        pada: input.pada,
      };
    });
  }

  async daftarRiwayatPerpindahan(kelasId?: string): Promise<RiwayatPerpindahanSiswa[]> {
    const rows = await this.db.riwayatPerpindahanSiswa.findMany({
      where: kelasId ? { OR: [{ dariKelasId: kelasId }, { keKelasId: kelasId }] } : undefined,
      orderBy: { pada: "desc" },
      take: 300,
    });
    return rows.map((r) => ({ ...r, pada: iso(r.pada) }));
  }

  async simpanGuru(g: { id?: string; nip: string | null; username: string | null; nama: string }): Promise<Guru> {
    return this.db.$transaction(async (tx) => {
      const row = g.id
        ? await tx.guru.update({ where: { id: g.id }, data: { nip: g.nip, username: g.username, nama: g.nama } })
        : await tx.guru.create({ data: { nip: g.nip, username: g.username, nama: g.nama } });
      await this.naikkanVersi(tx);
      return { id: row.id, nip: row.nip, username: row.username, nama: row.nama };
    });
  }

  async simpanWali(input: {
    periodeId: string;
    kelasId: string;
    guruId: string | null;
    catatan?: string | null;
    olehSub: string;
    olehNama: string;
    pada: string;
  }): Promise<RiwayatPenugasan | null> {
    return this.db.$transaction(async (tx) => {
      const lama = await tx.wali.findUnique({ where: { periodeId_kelasId: { periodeId: input.periodeId, kelasId: input.kelasId } } });
      if (input.guruId === null) {
        if (!lama) return null;
        await tx.wali.delete({ where: { periodeId_kelasId: { periodeId: input.periodeId, kelasId: input.kelasId } } });
        const id = randomUUID();
        const r: RiwayatPenugasan = {
          id,
          periodeId: input.periodeId,
          jenis: "WALI_KELAS",
          aksi: "HAPUS",
          kelasId: input.kelasId,
          mapelId: null,
          guruLamaId: lama.guruId,
          guruBaruId: null,
          catatan: input.catatan ?? null,
          olehSub: input.olehSub,
          olehNama: input.olehNama,
          pada: input.pada,
        };
        await tx.riwayatPenugasan.create({ data: { ...r, pada: new Date(input.pada) } });
        await this.naikkanVersi(tx);
        return r;
      }
      await tx.wali.upsert({
        where: { periodeId_kelasId: { periodeId: input.periodeId, kelasId: input.kelasId } },
        create: {
          periodeId: input.periodeId,
          kelasId: input.kelasId,
          guruId: input.guruId,
          ditetapkanOleh: input.olehNama,
          ditetapkanPada: new Date(input.pada),
        },
        update: {
          guruId: input.guruId,
          ditetapkanOleh: input.olehNama,
          ditetapkanPada: new Date(input.pada),
        },
      });
      const id = randomUUID();
      const r: RiwayatPenugasan = {
        id,
        periodeId: input.periodeId,
        jenis: "WALI_KELAS",
        aksi: lama ? "GANTI" : "TETAPKAN",
        kelasId: input.kelasId,
        mapelId: null,
        guruLamaId: lama?.guruId ?? null,
        guruBaruId: input.guruId,
        catatan: input.catatan ?? null,
        olehSub: input.olehSub,
        olehNama: input.olehNama,
        pada: input.pada,
      };
      await tx.riwayatPenugasan.create({ data: { ...r, pada: new Date(input.pada) } });
      await this.naikkanVersi(tx);
      return r;
    });
  }

  async simpanPengampu(input: {
    periodeId: string;
    mapelId: string;
    kelasId: string;
    guruId: string;
    catatan?: string | null;
    olehSub: string;
    olehNama: string;
    pada: string;
  }): Promise<RiwayatPenugasan> {
    return this.db.$transaction(async (tx) => {
      const lama = await tx.pengampu.findUnique({
        where: { periodeId_mapelId_kelasId: { periodeId: input.periodeId, mapelId: input.mapelId, kelasId: input.kelasId } },
      });
      await tx.pengampu.upsert({
        where: { periodeId_mapelId_kelasId: { periodeId: input.periodeId, mapelId: input.mapelId, kelasId: input.kelasId } },
        create: {
          periodeId: input.periodeId,
          mapelId: input.mapelId,
          kelasId: input.kelasId,
          guruId: input.guruId,
          ditetapkanOleh: input.olehNama,
          ditetapkanPada: new Date(input.pada),
        },
        update: {
          guruId: input.guruId,
          ditetapkanOleh: input.olehNama,
          ditetapkanPada: new Date(input.pada),
        },
      });
      const id = randomUUID();
      const r: RiwayatPenugasan = {
        id,
        periodeId: input.periodeId,
        jenis: "PENGAMPU",
        aksi: lama ? "GANTI" : "TETAPKAN",
        kelasId: input.kelasId,
        mapelId: input.mapelId,
        guruLamaId: lama?.guruId ?? null,
        guruBaruId: input.guruId,
        catatan: input.catatan ?? null,
        olehSub: input.olehSub,
        olehNama: input.olehNama,
        pada: input.pada,
      };
      await tx.riwayatPenugasan.create({ data: { ...r, pada: new Date(input.pada) } });
      await this.naikkanVersi(tx);
      return r;
    });
  }

  async hapusPengampu(input: {
    periodeId: string;
    mapelId: string;
    kelasId: string;
    catatan?: string | null;
    olehSub: string;
    olehNama: string;
    pada: string;
  }): Promise<RiwayatPenugasan | null> {
    return this.db.$transaction(async (tx) => {
      const lama = await tx.pengampu.findUnique({
        where: { periodeId_mapelId_kelasId: { periodeId: input.periodeId, mapelId: input.mapelId, kelasId: input.kelasId } },
      });
      if (!lama) return null;
      await tx.pengampu.delete({
        where: { periodeId_mapelId_kelasId: { periodeId: input.periodeId, mapelId: input.mapelId, kelasId: input.kelasId } },
      });
      const id = randomUUID();
      const r: RiwayatPenugasan = {
        id,
        periodeId: input.periodeId,
        jenis: "PENGAMPU",
        aksi: "HAPUS",
        kelasId: input.kelasId,
        mapelId: input.mapelId,
        guruLamaId: lama.guruId,
        guruBaruId: null,
        catatan: input.catatan ?? null,
        olehSub: input.olehSub,
        olehNama: input.olehNama,
        pada: input.pada,
      };
      await tx.riwayatPenugasan.create({ data: { ...r, pada: new Date(input.pada) } });
      await this.naikkanVersi(tx);
      return r;
    });
  }

  async daftarRiwayatPenugasan(periodeId?: string, kelasId?: string): Promise<RiwayatPenugasan[]> {
    const rows = await this.db.riwayatPenugasan.findMany({
      where: { ...(periodeId ? { periodeId } : {}), ...(kelasId ? { kelasId } : {}) },
      orderBy: { pada: "desc" },
      take: 300,
    });
    return rows.map((r) => ({
      id: r.id,
      periodeId: r.periodeId,
      jenis: r.jenis === "WALI_KELAS" ? "WALI_KELAS" : "PENGAMPU",
      aksi: r.aksi === "GANTI" ? "GANTI" : r.aksi === "HAPUS" ? "HAPUS" : "TETAPKAN",
      kelasId: r.kelasId,
      mapelId: r.mapelId,
      guruLamaId: r.guruLamaId,
      guruBaruId: r.guruBaruId,
      catatan: r.catatan,
      olehSub: r.olehSub,
      olehNama: r.olehNama,
      pada: iso(r.pada),
    }));
  }

  async sinkronSiswaMassal(items: readonly SinkronSiswaItem[]): Promise<HasilSinkronSiswa> {
    const seen = new Set<string>();
    const alasanDitolak: { nis: string; alasan: string }[] = [];
    let dipetakan = 0;
    let ditambah = 0;
    let diperbarui = 0;
    let duplikat = 0;
    let kelasBaru = 0;

    await this.db.$transaction(async (tx) => {
      const periodeAktif = await tx.periode.findFirst({ where: { aktif: true } });
      const existingKelas = await tx.kelas.findMany();
      const kelasMap = new Map(existingKelas.map((k) => [k.nama.toLowerCase(), k]));
      const existingSiswa = await tx.siswa.findMany();
      const siswaMap = new Map(existingSiswa.map((s) => [s.nis.toLowerCase(), s]));

      const processedEvents = new Set<string>();
      const maxSequenceByNis = new Map<string, number>();
      const eventIds = items.map((i) => i.eventId?.trim()).filter((v): v is string => Boolean(v));
      if (eventIds.length > 0) {
        const evRows = await tx.sinkronSiswaEvent.findMany({
          where: { eventId: { in: eventIds } },
          select: { eventId: true },
        });
        for (const r of evRows) processedEvents.add(r.eventId);
      }
      const nises = items.map((i) => (i.nis ?? "").trim()).filter(Boolean);
      if (nises.length > 0) {
        const seqGroups = await tx.sinkronSiswaEvent.groupBy({
          by: ["nis"],
          where: { nis: { in: nises } },
          _max: { sequence: true },
        });
        for (const g of seqGroups) maxSequenceByNis.set(g.nis.toLowerCase(), g._max.sequence ?? 0);
      }

      for (const item of items) {
        const eventId = item.eventId?.trim() || "";
        if (eventId && processedEvents.has(eventId)) {
          duplikat++;
          continue;
        }
        const nis = (item.nis ?? "").trim();
        const nama = (item.nama ?? "").trim();
        const namaKelas = (item.namaKelas ?? "").trim().replace(/\s+/g, " ");
        if (!nis) {
          alasanDitolak.push({ nis: "-", alasan: "NIS wajib diisi." });
          continue;
        }
        if (!nama) {
          alasanDitolak.push({ nis, alasan: "Nama siswa wajib diisi." });
          continue;
        }
        if (!namaKelas) {
          alasanDitolak.push({ nis, alasan: "Nama kelas wajib diisi." });
          continue;
        }
        const key = nis.toLowerCase();
        const seq = typeof item.sequence === "number" && Number.isFinite(item.sequence) && item.sequence > 0 ? item.sequence : 0;
        if (seq > 0 && seq <= (maxSequenceByNis.get(key) ?? 0)) {
          duplikat++;
          continue;
        }
        if (seen.has(key)) {
          duplikat++;
          continue;
        }
        seen.add(key);

        let kelas = kelasMap.get(namaKelas.toLowerCase());
        if (!kelas) {
          const pecah = pecahNamaKelas(namaKelas);
          kelas = await tx.kelas.create({ data: { nama: namaKelas, tingkat: pecah.tingkat, program: pecah.program } });
          kelasMap.set(namaKelas.toLowerCase(), kelas);
          kelasBaru++;
        }

        const rawStatus = item.status ?? "AKTIF";
        const status: "AKTIF" | "PINDAH" | "NONAKTIF" =
          rawStatus === "AKTIF" ? "AKTIF" : rawStatus === "PINDAH" ? "PINDAH" : "NONAKTIF";
        const nisn = item.nisn?.trim() || null;

        let lama = siswaMap.get(key);
        if (!lama && item.previousNis?.trim()) {
          lama = siswaMap.get(item.previousNis.trim().toLowerCase());
        }
        dipetakan++;
        if (!lama) {
          const created = await tx.siswa.create({ data: { nis, nisn, nama, kelasId: kelas.id, status } });
          siswaMap.set(key, created);
          ditambah++;
        } else {
          const nextNisn = nisn ?? lama.nisn;
          if (lama.nis !== nis || lama.nama !== nama || lama.nisn !== nextNisn || lama.kelasId !== kelas.id || lama.status !== status) {
            if (lama.kelasId !== kelas.id && periodeAktif) {
              await tx.riwayatPerpindahanSiswa.create({
                data: {
                  id: randomUUID(),
                  periodeId: periodeAktif.id,
                  siswaId: lama.id,
                  dariKelasId: lama.kelasId,
                  keKelasId: kelas.id,
                  alasan: "Sinkronisasi master siswa lintas portal",
                  olehSub: "system:sync",
                  olehNama: "Sinkronisasi Portal",
                  pada: new Date(),
                },
              });
            }
            const updated = await tx.siswa.update({
              where: { id: lama.id },
              data: { nis, nama, nisn: nextNisn, kelasId: kelas.id, status },
            });
            if (lama.nis.toLowerCase() !== key) siswaMap.delete(lama.nis.toLowerCase());
            siswaMap.set(key, updated);
            diperbarui++;
          }
        }

        if (eventId) {
          await tx.sinkronSiswaEvent.upsert({
            where: { eventId },
            update: {},
            create: { eventId, nis, sequence: seq },
          });
          processedEvents.add(eventId);
        }
        if (seq > (maxSequenceByNis.get(key) ?? 0)) {
          maxSequenceByNis.set(key, seq);
        }
      }
      if (ditambah > 0 || diperbarui > 0 || kelasBaru > 0) await this.naikkanVersi(tx);
    }, { timeout: 60_000 });

    return { dipetakan, ditambah, diperbarui, duplikat, ditolak: alasanDitolak.length, alasanDitolak, kelasBaru };
  }
}
