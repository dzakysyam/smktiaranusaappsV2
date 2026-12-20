/**
 * Store PostgreSQL lewat Prisma. Belum pernah dijalankan ke database sungguhan di lingkungan pembuatan
 * (npm/registry tidak tersedia); wajib diuji dengan `npm run db:migrate` + uji integrasi sebelum produksi.
 */
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { Agenda } from "@/domain/kalender";
import type { Ambang, Nilai } from "@/domain/nilai";
import type { FeedbackRapor, RaporKelas } from "@/domain/rapor";
import type { RiwayatTindakLanjut, TindakLanjut } from "@/domain/tindak-lanjut";
import type { CatatanUjian, Ujian } from "@/domain/ujian";
import type { ErapStore, Guru, Kelas, Mapel, Pengampu, Periode, PerubahanNilai, RiwayatNilai, Siswa, Wali } from "./types";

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
    return this.db.pengampu.findMany({ where: { periodeId } });
  }
  async daftarWali(periodeId: string): Promise<Wali[]> {
    return this.db.wali.findMany({ where: { periodeId } });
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

  async daftarRaporKelas(periodeId: string): Promise<RaporKelas[]> {
    return (await this.db.raporKelas.findMany({ where: { periodeId } })).map((r) => ({ ...r, diperbaruiPada: iso(r.diperbaruiPada) }));
  }
  async simpanRaporKelas(r: RaporKelas, f: FeedbackRapor) {
    await this.db.$transaction(async (tx) => {
      await tx.raporKelas.upsert({
        where: { periodeId_kelasId: { periodeId: r.periodeId, kelasId: r.kelasId } },
        create: { ...r, diperbaruiPada: new Date(r.diperbaruiPada) },
        update: { status: r.status, diperbaruiPada: new Date(r.diperbaruiPada) },
      });
      await tx.feedbackRapor.create({ data: { ...f, pada: new Date(f.pada) } });
      await this.naikkanVersi(tx);
    });
  }
  async daftarFeedbackRapor(periodeId: string): Promise<FeedbackRapor[]> {
    return (await this.db.feedbackRapor.findMany({ where: { periodeId }, orderBy: { pada: "asc" } })).map((f) => ({ ...f, pada: iso(f.pada) }));
  }
}
