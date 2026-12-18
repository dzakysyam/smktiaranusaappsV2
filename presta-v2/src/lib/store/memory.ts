import { randomUUID } from "node:crypto";
import { JADWAL_BAWAAN, type Jadwal } from "@/domain/presensi";
import type {
  Finalisasi,
  HariLibur,
  HasilTulis,
  Jejak,
  KontakOrangTua,
  NotifikasiKeluar,
  TautanKontak,
  KartuQr,
  Kelas,
  LogPindai,
  OutboxLaporan,
  Pengajuan,
  Petugas,
  Presensi,
  PrestaStore,
  Siswa,
  TahunAjaran,
} from "./types";

/**
 * Penyimpanan di memori. Hanya untuk uji otomatis dan pratinjau; meniru aturan unik database
 * (siswa+tanggal, hash token) supaya perilaku pindai bersamaan bisa diuji tanpa PostgreSQL.
 */
export function buatStoreMemori(): PrestaStore & { readonly _data: DataMemori } {
  const d: DataMemori = {
    kelas: new Map(),
    siswa: new Map(),
    kartu: new Map(),
    jadwal: new Map(JADWAL_BAWAAN.map((j) => [j.hari, j])),
    libur: new Map(),
    tahunAjaran: new Map(),
    presensi: new Map(),
    finalisasi: new Map(),
    pengajuan: new Map(),
    jejak: [],
    log: [],
    petugas: new Map(),
    outbox: new Map(),
    kontak: new Map(),
    tautan: new Map(),
    notifikasi: new Map(),
    pengaturan: new Map(),
  };
  const kunciP = (siswaId: string, tanggal: string) => `${siswaId}|${tanggal}`;
  const salin = <T>(v: T): T => (v === null || v === undefined ? v : structuredClone(v));

  const store: PrestaStore & { readonly _data: DataMemori } = {
    _data: d,

    async daftarKelas() {
      return [...d.kelas.values()].sort((a, b) => a.nama.localeCompare(b.nama, "id", { numeric: true })).map(salin);
    },
    async ambilKelas(id) {
      return salin(d.kelas.get(id) ?? null);
    },
    async simpanKelas(k) {
      for (const x of d.kelas.values()) {
        if (x.nama === k.nama && x.id !== k.id) throw new Error("Nama kelas sudah dipakai.");
      }
      const row: Kelas = { id: k.id ?? randomUUID(), nama: k.nama, waliUsername: k.waliUsername, aktif: k.aktif };
      d.kelas.set(row.id, row);
      return salin(row);
    },

    async daftarSiswa(f = {}) {
      const cari = f.cari?.trim().toLowerCase();
      return [...d.siswa.values()]
        .filter((s) => (f.kelasId ? s.kelasId === f.kelasId : true))
        .filter((s) => (f.status ? s.status === f.status : true))
        .filter((s) => (f.ids ? f.ids.includes(s.id) : true))
        .filter((s) => (cari ? s.nama.toLowerCase().includes(cari) || s.nis.toLowerCase().includes(cari) : true))
        .sort((a, b) => a.nama.localeCompare(b.nama, "id"))
        .map(salin);
    },
    async ambilSiswa(id) {
      return salin(d.siswa.get(id) ?? null);
    },
    async ambilSiswaNis(nis) {
      return salin([...d.siswa.values()].find((s) => s.nis === nis) ?? null);
    },
    async simpanSiswa(s) {
      for (const x of d.siswa.values()) {
        if (x.nis === s.nis && x.id !== s.id) throw new Error("NIS sudah dipakai siswa lain.");
      }
      const row: Siswa = { id: s.id ?? randomUUID(), nis: s.nis, nama: s.nama, jenisKelamin: s.jenisKelamin, status: s.status, kelasId: s.kelasId };
      d.siswa.set(row.id, row);
      return salin(row);
    },
    async hapusSiswa(ids) {
      const set = new Set(ids);
      let count = 0;
      for (const id of set) {
        if (d.siswa.delete(id)) count += 1;
      }
      for (const [id, k] of d.kartu) if (set.has(k.siswaId)) d.kartu.delete(id);
      for (const [k, p] of d.presensi) if (set.has(p.siswaId)) d.presensi.delete(k);
      for (const [id, pg] of d.pengajuan) if (set.has(pg.siswaId)) d.pengajuan.delete(id);
      for (const [id, c] of d.kontak) if (set.has(c.siswaId)) d.kontak.delete(id);
      for (const [id, t] of d.tautan) if (set.has(t.siswaId)) d.tautan.delete(id);
      return count;
    },

    async kartuDenganHash(hash) {
      return salin([...d.kartu.values()].find((k) => k.tokenHash === hash) ?? null);
    },
    async kartuAktif(siswaIds) {
      const set = new Set(siswaIds);
      return [...d.kartu.values()].filter((k) => set.has(k.siswaId) && !k.dicabutPada).map(salin);
    },
    async terbitkanKartu(i) {
      for (const k of d.kartu.values()) {
        if (k.tokenHash === i.tokenHash) throw new Error("Token bentrok, ulangi penerbitan.");
      }
      for (const [id, k] of d.kartu) {
        if (k.siswaId === i.siswaId && !k.dicabutPada) {
          d.kartu.set(id, { ...k, dicabutPada: i.pada, alasanCabut: i.alasanGanti ?? "Diganti kartu baru" });
        }
      }
      const row: KartuQr = {
        id: randomUUID(),
        siswaId: i.siswaId,
        tokenHash: i.tokenHash,
        tokenCipher: i.tokenCipher,
        dibuatOleh: i.oleh,
        dibuatPada: i.pada,
        dicabutPada: null,
        alasanCabut: null,
      };
      d.kartu.set(row.id, row);
      return salin(row);
    },
    async cabutKartu(i) {
      let n = 0;
      for (const [id, k] of d.kartu) {
        if (k.siswaId === i.siswaId && !k.dicabutPada) {
          d.kartu.set(id, { ...k, dicabutPada: i.pada, alasanCabut: i.alasan });
          n += 1;
        }
      }
      return n;
    },

    async daftarJadwal() {
      return [...d.jadwal.values()].sort((a, b) => a.hari - b.hari).map(salin);
    },
    async simpanJadwal(list) {
      for (const j of list) d.jadwal.set(j.hari, { ...j });
    },
    async ambilLibur(tanggal) {
      return salin(d.libur.get(tanggal) ?? null);
    },
    async daftarLibur(dari, sampai) {
      return [...d.libur.values()].filter((l) => l.tanggal >= dari && l.tanggal <= sampai).sort((a, b) => a.tanggal.localeCompare(b.tanggal)).map(salin);
    },
    async simpanLibur(l) {
      d.libur.set(l.tanggal, { ...l });
    },
    async hapusLibur(tanggal) {
      d.libur.delete(tanggal);
    },
    async daftarTahunAjaran() {
      return [...d.tahunAjaran.values()].sort((a, b) => b.mulai.localeCompare(a.mulai)).map(salin);
    },
    async simpanTahunAjaran(t) {
      const row: TahunAjaran = { id: t.id ?? randomUUID(), nama: t.nama, mulai: t.mulai, selesai: t.selesai, aktif: t.aktif };
      if (row.aktif) {
        for (const [id, x] of d.tahunAjaran) if (x.aktif && id !== row.id) d.tahunAjaran.set(id, { ...x, aktif: false });
      }
      d.tahunAjaran.set(row.id, row);
      return salin(row);
    },

    async ambilPresensi(siswaId, tanggal) {
      return salin(d.presensi.get(kunciP(siswaId, tanggal)) ?? null);
    },
    async daftarPresensi(f) {
      const set = f.siswaIds ? new Set(f.siswaIds) : null;
      return [...d.presensi.values()]
        .filter((p) => p.tanggal >= f.dari && p.tanggal <= f.sampai && (!set || set.has(p.siswaId)))
        .map(salin);
    },
    async catatMasuk(i): Promise<HasilTulis> {
      const k = kunciP(i.siswaId, i.tanggal);
      const ada = d.presensi.get(k);
      if (!ada) {
        const row: Presensi = {
          id: randomUUID(),
          siswaId: i.siswaId,
          tanggal: i.tanggal,
          kelasId: i.kelasId,
          status: "HADIR",
          terlambat: i.terlambat,
          menitTerlambat: i.menitTerlambat,
          jamMasuk: i.pada,
          jamPulang: null,
          sumberMasuk: i.sumber,
          sumberPulang: null,
          catatan: i.catatan,
          dicatatOleh: i.oleh,
          diperbaruiPada: i.pada,
        };
        d.presensi.set(k, row);
        return { hasil: "BARU", catatan: salin(row) };
      }
      if (ada.jamMasuk) return { hasil: "SUDAH", catatan: salin(ada) };
      const row: Presensi = {
        ...ada,
        status: "HADIR",
        terlambat: i.terlambat,
        menitTerlambat: i.menitTerlambat,
        jamMasuk: i.pada,
        sumberMasuk: i.sumber,
        catatan: i.catatan ?? ada.catatan,
        dicatatOleh: i.oleh,
        diperbaruiPada: i.pada,
      };
      d.presensi.set(k, row);
      return { hasil: "DIPERBARUI", catatan: salin(row) };
    },
    async catatPulang(i): Promise<HasilTulis> {
      const k = kunciP(i.siswaId, i.tanggal);
      const ada = d.presensi.get(k);
      if (!ada) {
        const row: Presensi = {
          id: randomUUID(),
          siswaId: i.siswaId,
          tanggal: i.tanggal,
          kelasId: i.kelasId,
          status: "HADIR",
          terlambat: false,
          menitTerlambat: 0,
          jamMasuk: null,
          jamPulang: i.pada,
          sumberMasuk: null,
          sumberPulang: i.sumber,
          catatan: i.catatan,
          dicatatOleh: i.oleh,
          diperbaruiPada: i.pada,
        };
        d.presensi.set(k, row);
        return { hasil: "BARU", catatan: salin(row) };
      }
      if (ada.jamPulang) return { hasil: "SUDAH", catatan: salin(ada) };
      const row: Presensi = { ...ada, jamPulang: i.pada, sumberPulang: i.sumber, diperbaruiPada: i.pada };
      d.presensi.set(k, row);
      return { hasil: "DIPERBARUI", catatan: salin(row) };
    },
    async aturStatus(i) {
      const k = kunciP(i.siswaId, i.tanggal);
      const ada = d.presensi.get(k) ?? null;
      const pada = new Date().toISOString();
      const row: Presensi = ada
        ? {
            ...ada,
            status: i.status,
            terlambat: i.status === "HADIR" ? ada.terlambat : false,
            menitTerlambat: i.status === "HADIR" ? ada.menitTerlambat : 0,
            catatan: i.catatan ?? ada.catatan,
            dicatatOleh: i.oleh,
            diperbaruiPada: pada,
          }
        : {
            id: randomUUID(),
            siswaId: i.siswaId,
            tanggal: i.tanggal,
            kelasId: i.kelasId,
            status: i.status,
            terlambat: false,
            menitTerlambat: 0,
            jamMasuk: null,
            jamPulang: null,
            sumberMasuk: i.sumber,
            sumberPulang: null,
            catatan: i.catatan,
            dicatatOleh: i.oleh,
            diperbaruiPada: pada,
          };
      d.presensi.set(k, row);
      return { sebelum: salin(ada), sesudah: salin(row) };
    },

    async ambilFinalisasi(kelasId, tanggal) {
      return salin(d.finalisasi.get(`${kelasId}|${tanggal}`) ?? null);
    },
    async daftarFinalisasi(dari, sampai) {
      return [...d.finalisasi.values()].filter((f) => f.tanggal >= dari && f.tanggal <= sampai).map(salin);
    },
    async finalisasiKelas(i) {
      const kf = `${i.kelasId}|${i.tanggal}`;
      if (d.finalisasi.has(kf)) return null;
      const dibuat: string[] = [];
      for (const siswaId of i.siswaIds) {
        const k = kunciP(siswaId, i.tanggal);
        if (d.presensi.has(k)) continue;
        d.presensi.set(k, {
          id: randomUUID(),
          siswaId,
          tanggal: i.tanggal,
          kelasId: i.kelasId,
          status: "TANPA_KETERANGAN",
          terlambat: false,
          menitTerlambat: 0,
          jamMasuk: null,
          jamPulang: null,
          sumberMasuk: "FINALISASI",
          sumberPulang: null,
          catatan: null,
          dicatatOleh: i.oleh,
          diperbaruiPada: i.pada,
        });
        dibuat.push(siswaId);
      }
      const f: Finalisasi = { kelasId: i.kelasId, tanggal: i.tanggal, oleh: i.oleh, olehNama: i.olehNama, pada: i.pada, jumlahTanpaKeterangan: dibuat.length };
      d.finalisasi.set(kf, f);
      return { finalisasi: salin(f), dibuat };
    },

    async buatPengajuan(p) {
      const row: Pengajuan = { ...p, id: randomUUID(), status: "DIAJUKAN", diputuskanOleh: null, diputuskanOlehNama: null, diputuskanPada: null, catatanPutusan: null };
      d.pengajuan.set(row.id, row);
      return salin(row);
    },
    async ambilPengajuan(id) {
      return salin(d.pengajuan.get(id) ?? null);
    },
    async daftarPengajuan(f = {}) {
      return [...d.pengajuan.values()]
        .filter((p) => (f.status ? p.status === f.status : true))
        .filter((p) => (f.kelasIds ? p.kelasId !== null && f.kelasIds.includes(p.kelasId) : true))
        .filter((p) => (f.tanggal ? p.tanggal === f.tanggal : true))
        .filter((p) => (f.siswaId ? p.siswaId === f.siswaId : true))
        .sort((a, b) => b.diajukanPada.localeCompare(a.diajukanPada))
        .slice(0, f.batas ?? 200)
        .map(salin);
    },
    async putuskanPengajuan(i) {
      const p = d.pengajuan.get(i.id);
      if (!p || p.status !== "DIAJUKAN") return null;
      const row: Pengajuan = { ...p, status: i.status, diputuskanOleh: i.oleh, diputuskanOlehNama: i.olehNama, diputuskanPada: i.pada, catatanPutusan: i.catatan };
      d.pengajuan.set(i.id, row);
      return salin(row);
    },

    async tambahJejak(j) {
      d.jejak.push({ ...j, id: randomUUID() });
    },
    async daftarJejak(f) {
      return d.jejak
        .filter((j) => (f.siswaId ? j.siswaId === f.siswaId : true))
        .filter((j) => (f.tanggal ? j.tanggal === f.tanggal : true))
        .sort((a, b) => b.pada.localeCompare(a.pada))
        .slice(0, f.batas ?? 100)
        .map(salin);
    },

    async tambahLogPindai(l) {
      d.log.push({ ...l, id: randomUUID() });
      if (d.log.length > 5000) d.log.splice(0, d.log.length - 5000);
    },
    async daftarLogPindai(f) {
      return d.log.filter((l) => l.tanggal === f.tanggal).sort((a, b) => b.pada.localeCompare(a.pada)).slice(0, f.batas).map(salin);
    },

    async ambilPetugas(username) {
      return salin(d.petugas.get(username.toLowerCase()) ?? null);
    },
    async daftarPetugas() {
      return [...d.petugas.values()].sort((a, b) => a.nama.localeCompare(b.nama, "id")).map(salin);
    },
    async simpanPetugas(p) {
      d.petugas.set(p.username.toLowerCase(), { ...p, username: p.username.toLowerCase() });
    },

    async ambilOutbox(periode) {
      return salin([...d.outbox.values()].find((o) => o.periode === periode) ?? null);
    },
    async simpanOutbox(o) {
      const lama = [...d.outbox.values()].find((x) => x.periode === o.periode);
      const row: OutboxLaporan = { ...o, id: o.id ?? lama?.id ?? randomUUID() };
      d.outbox.set(row.id, row);
      return salin(row);
    },
    async daftarOutboxSiap(pada, batas) {
      return [...d.outbox.values()].filter((o) => o.status !== "TERKIRIM" && o.berikutnya <= pada).slice(0, batas).map(salin);
    },

    async daftarKontak(siswaIds) {
      const set = new Set(siswaIds);
      return [...d.kontak.values()].filter((k) => set.has(k.siswaId)).sort((a, b) => a.dibuatPada.localeCompare(b.dibuatPada)).map(salin);
    },
    async ambilKontak(id) {
      return salin(d.kontak.get(id) ?? null);
    },
    async simpanKontak(k) {
      const row: KontakOrangTua = { ...k, id: k.id ?? randomUUID() };
      d.kontak.set(row.id, row);
      return salin(row);
    },
    async hapusKontak(id) {
      d.kontak.delete(id);
    },

    async simpanTautan(t) {
      const row: TautanKontak = { ...t, id: t.id ?? randomUUID() };
      for (const x of d.tautan.values()) if (x.kodeHash === row.kodeHash && x.id !== row.id) throw new Error("Kode tautan bentrok.");
      d.tautan.set(row.id, row);
      return salin(row);
    },
    async tautanDenganHash(kodeHash) {
      return salin([...d.tautan.values()].find((t) => t.kodeHash === kodeHash) ?? null);
    },
    async pakaiTautan(id, pada, maksPakai) {
      const t = d.tautan.get(id);
      if (!t || t.dicabutPada || t.kedaluwarsaPada <= pada || t.jumlahPakai >= maksPakai) return false;
      d.tautan.set(id, { ...t, jumlahPakai: t.jumlahPakai + 1 });
      return true;
    },
    async cabutTautanSiswa(siswaId, pada) {
      let n = 0;
      for (const t of d.tautan.values()) {
        if (t.siswaId === siswaId && !t.dicabutPada) {
          d.tautan.set(t.id, { ...t, dicabutPada: pada });
          n += 1;
        }
      }
      return n;
    },
    async daftarTautanAktif(siswaId, pada) {
      return [...d.tautan.values()].filter((t) => t.siswaId === siswaId && !t.dicabutPada && t.kedaluwarsaPada > pada).map(salin);
    },

    async antreNotifikasi(n) {
      for (const x of d.notifikasi.values()) if (x.kunci === n.kunci) return false;
      const row: NotifikasiKeluar = { ...n, id: randomUUID() };
      d.notifikasi.set(row.id, row);
      return true;
    },
    async daftarNotifikasiSiap(pada, batas) {
      return [...d.notifikasi.values()]
        .filter((n) => n.status === "MENUNGGU" && n.berikutnya <= pada)
        .sort((a, b) => a.dibuatPada.localeCompare(b.dibuatPada))
        .slice(0, batas)
        .map(salin);
    },
    async perbaruiNotifikasi(id, ubah) {
      const n = d.notifikasi.get(id);
      if (n) d.notifikasi.set(id, { ...n, ...ubah });
    },
    async daftarNotifikasiTerbaru(batas) {
      return [...d.notifikasi.values()].sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada)).slice(0, batas).map(salin);
    },
    async hitungNotifikasi(sejak) {
      const out = { MENUNGGU: 0, TERKIRIM: 0, GAGAL: 0 };
      for (const n of d.notifikasi.values()) if (n.dibuatPada >= sejak) out[n.status] += 1;
      return out;
    },

    async ambilPengaturan<T>(kunci: string) {
      return salin((d.pengaturan.get(kunci) as T | undefined) ?? null);
    },
    async simpanPengaturan(kunci, nilai) {
      d.pengaturan.set(kunci, salin(nilai));
    },
  };
  return store;
}

export type DataMemori = {
  kelas: Map<string, Kelas>;
  siswa: Map<string, Siswa>;
  kartu: Map<string, KartuQr>;
  jadwal: Map<number, Jadwal>;
  libur: Map<string, HariLibur>;
  tahunAjaran: Map<string, TahunAjaran>;
  presensi: Map<string, Presensi>;
  finalisasi: Map<string, Finalisasi>;
  pengajuan: Map<string, Pengajuan>;
  jejak: Jejak[];
  log: LogPindai[];
  petugas: Map<string, Petugas>;
  outbox: Map<string, OutboxLaporan>;
  kontak: Map<string, KontakOrangTua>;
  tautan: Map<string, TautanKontak>;
  notifikasi: Map<string, NotifikasiKeluar>;
  pengaturan: Map<string, unknown>;
};
