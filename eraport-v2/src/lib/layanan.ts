/**
 * Layanan eRapor. Semua angka dasbor, tabel, klasemen, dan laporan dihitung di sini dari data backend,
 * memakai fungsi domain yang sama. Pemeriksaan hak akses juga di sini (bukan hanya menyembunyikan menu).
 */
import { randomUUID } from "node:crypto";
import {
  adalahWali,
  cakupanAktor,
  dalamCakupan,
  punyaIzin,
  type Aktor,
  type Izin,
  type Peran,
} from "@/domain/akses";
import {
  bolehUbahStatusFeedback,
  feedbackDalamCakupan,
  KATEGORI_FEEDBACK,
  rapikanTeksFeedback,
  STATUS_FEEDBACK,
  validasiBuatFeedback,
  type BalasanFeedback,
  type FeedbackUtas,
  type KategoriFeedback,
  type RiwayatFeedback,
  type StatusFeedback,
} from "@/domain/feedback";
import { agendaDalamBulan, KATEGORI_AGENDA, tanggalJakarta, type KategoriAgenda } from "@/domain/kalender";
import { hitungKlasemen, RUMUS_KLASEMEN, type BarisKlasemen, type SiswaKlasemen } from "@/domain/klasemen";
import {
  bulatkan2,
  rataRataNilai,
  hitungKelengkapan,
  kunciNilai,
  nilaiSah,
  persen,
  statusKetuntasan,
  type Ambang,
  type Istilah,
  type Nilai,
  type StatusKetuntasan,
} from "@/domain/nilai";
import { notifikasiUntukAktor, type JenisNotifikasi, type Notifikasi } from "@/domain/notifikasi";
import { LABEL_STATUS_RAPOR, nilaiTerkunci, periksaAksiRapor, aturanAksi, type AksiRapor, type StatusRapor } from "@/domain/rapor";
import {
  periksaBaru,
  periksaPerubahan,
  rapikanTeks,
  statusTerbuka,
  type KategoriTindakLanjut,
  type PerubahanTindakLanjut,
  type SumberTindakLanjut,
  type TindakLanjut,
} from "@/domain/tindak-lanjut";
import { bolehUbahCatatan, rapikanAlasan, type StatusCatatanUjian } from "@/domain/ujian";
import type {
  ErapStore,
  Guru,
  HasilSinkronSiswa,
  Kelas,
  Mapel,
  Pengampu,
  Periode,
  SinkronSiswaItem,
  Siswa,
} from "./store/types";

export class GalatLayanan extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409, pesan: string) {
    super(pesan);
  }
}

function wajibIzin(a: Aktor, izin: Izin) {
  if (!punyaIzin(a, izin)) throw new GalatLayanan(403, "Akses ditolak untuk peran Anda.");
}

function buatItemNotifikasi(input: {
  eventKey: string;
  penerimaSub?: string | null;
  penerimaGuruId?: string | null;
  penerimaPeran?: Peran | null;
  penerimaSiswaId?: string | null;
  jenis: JenisNotifikasi;
  judul: string;
  ringkasan: string;
  tautan: string;
  pada: string;
}): Notifikasi {
  return {
    id: randomUUID(),
    eventKey: input.eventKey,
    penerimaSub: input.penerimaSub ?? null,
    penerimaGuruId: input.penerimaGuruId ?? null,
    penerimaPeran: input.penerimaPeran ?? null,
    penerimaSiswaId: input.penerimaSiswaId ?? null,
    jenis: input.jenis,
    judul: input.judul.slice(0, 120),
    ringkasan: input.ringkasan.slice(0, 260),
    tautan: input.tautan,
    dibacaPada: null,
    dibuatPada: input.pada,
  };
}

export function labelPeriode(p: Periode): string {
  return `${p.tahunAjaran} · Semester ${p.semester === "GANJIL" ? "Ganjil" : "Genap"}`;
}

/* ------------------------------------------------------------------ konteks */

export type Konteks = {
  readonly store: ErapStore;
  readonly periode: Periode;
  readonly semuaPeriode: readonly Periode[];
  readonly kelas: ReadonlyMap<string, Kelas>;
  readonly guru: ReadonlyMap<string, Guru>;
  readonly mapel: ReadonlyMap<string, Mapel>;
  readonly siswa: ReadonlyMap<string, Siswa>;
  readonly pengampu: readonly Pengampu[];
  readonly waliPerKelas: ReadonlyMap<string, string>;
  readonly ambang: ReadonlyMap<string, Ambang>;
  readonly nilai: ReadonlyMap<string, Nilai>;
  readonly raporPerKelas: ReadonlyMap<string, StatusRapor>;
};

export async function periodeAktif(store: ErapStore): Promise<Periode | null> {
  const semua = await store.daftarPeriode();
  return semua.find((p) => p.aktif) ?? null;
}

export async function muatKonteks(store: ErapStore, periodeId?: string): Promise<Konteks | null> {
  const semuaPeriode = await store.daftarPeriode();
  const periode = periodeId ? semuaPeriode.find((p) => p.id === periodeId) : semuaPeriode.find((p) => p.aktif);
  if (!periode) return null;
  const [kelas, guru, mapel, siswa, pengampu, wali, ambang, nilai, rapor] = await Promise.all([
    store.daftarKelas(),
    store.daftarGuru(),
    store.daftarMapel(),
    store.daftarSiswa(),
    store.daftarPengampu(periode.id),
    store.daftarWali(periode.id),
    store.daftarAmbang(periode.id),
    store.daftarNilai(periode.id),
    store.daftarRaporKelas(periode.id),
  ]);
  return {
    store,
    periode,
    semuaPeriode,
    kelas: new Map(kelas.map((k) => [k.id, k])),
    guru: new Map(guru.map((g) => [g.id, g])),
    mapel: new Map(mapel.map((m) => [m.id, m])),
    siswa: new Map(siswa.map((s) => [s.id, s])),
    pengampu,
    waliPerKelas: new Map(wali.map((w) => [w.kelasId, w.guruId])),
    ambang: new Map(ambang.map((a) => [a.mapelId, a])),
    nilai: new Map(nilai.map((n) => [kunciNilai(n.siswaId, n.mapelId), n])),
    raporPerKelas: new Map(rapor.map((r) => [r.kelasId, r.status])),
  };
}

// Arsip rapor mengikuti kelas saat terbit. Sinkronisasi, penugasan, dan dasbor tetap memakai kelas induk.
async function muatKonteksRapor(store: ErapStore, periodeId?: string) {
  const k = await muatKonteks(store, periodeId);
  if (!k) return null;
  const anggota = await store.daftarAnggotaRapor(k.periode.id);
  const siswa = new Map(k.siswa);
  for (const row of anggota) {
    const asal = siswa.get(row.siswaId);
    if (asal) siswa.set(row.siswaId, { ...asal, kelasId: row.kelasId });
  }
  return { ...k, siswa, siswaTerarsip: new Set(anggota.map((row) => row.siswaId)) };
}

function siswaAktifKelas(k: Konteks, kelasId: string): Siswa[] {
  return [...k.siswa.values()].filter((s) => s.kelasId === kelasId && s.status === "AKTIF").sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

function pengampuUntuk(k: Konteks, mapelId: string, kelasId: string): Pengampu | undefined {
  return k.pengampu.find((p) => p.mapelId === mapelId && p.kelasId === kelasId);
}

function statusRapor(k: Konteks, kelasId: string): StatusRapor {
  return k.raporPerKelas.get(kelasId) ?? "DRAF";
}

/* ------------------------------------------------------------------ aktor */

export type DataSesi = {
  readonly sub: string;
  readonly nama: string;
  readonly peran: Peran;
  readonly nip?: string;
  readonly username?: string;
  readonly nis?: string;
};

/** Menautkan sesi SSO ke data eRapor: guru lewat NIP/username Humanis, siswa lewat NIS. Tidak pernah lewat nama. */
export async function bangunAktor(store: ErapStore, sesi: DataSesi): Promise<Aktor> {
  const periode = await periodeAktif(store);
  let guruId: string | null = null;
  let siswaId: string | null = null;
  if (sesi.peran === "GURU" || sesi.peran === "BK") {
    const g = (sesi.nip && (await store.guruByIdentitas(sesi.nip))) || (sesi.username && (await store.guruByIdentitas(sesi.username))) || null;
    guruId = g?.id ?? null;
  }
  if (sesi.peran === "SISWA" && sesi.nis) {
    const s = await store.siswaByNis(sesi.nis);
    siswaId = s && s.status === "AKTIF" ? s.id : null;
  }
  let mengajar: { mapelId: string; kelasId: string }[] = [];
  let kelasWali: string[] = [];
  if (guruId && periode && sesi.peran === "GURU") {
    const [p, w] = await Promise.all([store.daftarPengampu(periode.id), store.daftarWali(periode.id)]);
    mengajar = p.filter((x) => x.guruId === guruId).map((x) => ({ mapelId: x.mapelId, kelasId: x.kelasId }));
    kelasWali = w.filter((x) => x.guruId === guruId).map((x) => x.kelasId);
  }
  return { sub: sesi.sub, nama: sesi.nama, peran: sesi.peran, guruId, mengajar, kelasWali, siswaId };
}

/* ------------------------------------------------------------------ bawah ambang */

export type BarisBawahAmbang = {
  readonly siswaId: string;
  readonly nis: string;
  readonly nama: string;
  readonly kelasId: string;
  readonly kelas: string;
  readonly program: string;
  readonly mapelId: string;
  readonly mapel: string;
  readonly komponen: string;
  readonly nilai: number;
  readonly ambang: number;
  readonly istilah: Istilah;
  readonly guru: string | null;
  readonly tindakLanjut: { id: string; status: TindakLanjut["status"]; penanggungJawab: string | null; diperbaruiPada: string } | null;
  readonly diperbaruiPada: string;
};

function tindakLanjutTerakhir(daftar: readonly TindakLanjut[], siswaId: string, mapelId: string, sumber: SumberTindakLanjut, ujianId?: string) {
  return daftar
    .filter((t) => t.siswaId === siswaId && t.mapelId === mapelId && t.sumber === sumber && (ujianId === undefined || t.ujianId === ujianId))
    .sort((a, b) => b.diperbaruiPada.localeCompare(a.diperbaruiPada))[0];
}

export async function hitungBawahAmbang(k: Konteks, a: Aktor | null): Promise<BarisBawahAmbang[]> {
  const cakupan = a ? cakupanAktor(a) : ({ semua: true } as const);
  const tl = await k.store.daftarTindakLanjut(k.periode.id);
  const hasil: BarisBawahAmbang[] = [];
  for (const p of k.pengampu) {
    if (!dalamCakupan(cakupan, p.mapelId, p.kelasId)) continue;
    const amb = k.ambang.get(p.mapelId);
    const kelas = k.kelas.get(p.kelasId);
    const mapel = k.mapel.get(p.mapelId);
    if (!amb || !kelas || !mapel) continue;
    for (const s of siswaAktifKelas(k, p.kelasId)) {
      const n = k.nilai.get(kunciNilai(s.id, p.mapelId));
      if (statusKetuntasan(n, amb) !== "DI_BAWAH" || !n || n.nilaiAkhir === null) continue;
      const t = tindakLanjutTerakhir(tl, s.id, p.mapelId, "BAWAH_AMBANG");
      hasil.push({
        siswaId: s.id,
        nis: s.nis,
        nama: s.nama,
        kelasId: kelas.id,
        kelas: kelas.nama,
        program: kelas.program,
        mapelId: mapel.id,
        mapel: mapel.nama,
        komponen: "Nilai akhir",
        nilai: bulatkan2(n.nilaiAkhir),
        ambang: amb.nilai,
        istilah: amb.istilah,
        guru: k.guru.get(p.guruId)?.nama ?? null,
        tindakLanjut: t
          ? { id: t.id, status: t.status, penanggungJawab: k.guru.get(t.penanggungJawabGuruId)?.nama ?? null, diperbaruiPada: t.diperbaruiPada }
          : null,
        diperbaruiPada: t?.diperbaruiPada ?? n.diperbaruiPada,
      });
    }
  }
  return hasil.sort((x, y) => x.kelas.localeCompare(y.kelas, "id") || x.nama.localeCompare(y.nama, "id") || x.mapel.localeCompare(y.mapel, "id"));
}

export async function daftarBawahAmbang(store: ErapStore, a: Aktor) {
  wajibIzin(a, "bawah_ambang:lihat");
  const k = await muatKonteks(store);
  if (!k) return { periode: null, baris: [] as BarisBawahAmbang[], jumlahSiswa: 0, istilah: [] as Istilah[] };
  const baris = await hitungBawahAmbang(k, a);
  return {
    periode: { id: k.periode.id, label: labelPeriode(k.periode) },
    baris,
    jumlahSiswa: new Set(baris.map((b) => b.siswaId)).size,
    istilah: [...new Set(baris.map((b) => b.istilah))],
  };
}

/* ------------------------------------------------------------------ catatan ujian */

export async function daftarCatatanUjian(store: ErapStore, a: Aktor) {
  wajibIzin(a, "ujian:lihat");
  const k = await muatKonteks(store);
  if (!k) return { periode: null, baris: [], ringkasan: { TIDAK_IKUT: 0, SUSULAN_DIJADWALKAN: 0, SUSULAN_SELESAI: 0, BELUM_DIVERIFIKASI: 0 }, ujian: [], pesertaDapatDicatat: [] };
  const cakupan = cakupanAktor(a);
  const [ujian, catatan, tl] = await Promise.all([store.daftarUjian(k.periode.id), store.daftarCatatanUjian(k.periode.id), store.daftarTindakLanjut(k.periode.id)]);
  const petaUjian = new Map(ujian.map((u) => [u.id, u]));
  const ringkasan: Record<StatusCatatanUjian, number> = { TIDAK_IKUT: 0, SUSULAN_DIJADWALKAN: 0, SUSULAN_SELESAI: 0, BELUM_DIVERIFIKASI: 0 };
  const baris = [];
  for (const c of catatan) {
    const u = petaUjian.get(c.ujianId);
    const s = k.siswa.get(c.siswaId);
    if (!u || !s) continue;
    if (!dalamCakupan(cakupan, u.mapelId, s.kelasId)) continue;
    ringkasan[c.status]++;
    const t = tindakLanjutTerakhir(tl, s.id, u.mapelId, "CATATAN_UJIAN", u.id);
    baris.push({
      id: c.id,
      ujianId: u.id,
      siswaId: s.id,
      nis: s.nis,
      nama: s.nama,
      kelas: k.kelas.get(s.kelasId)?.nama ?? "-",
      mapelId: u.mapelId,
      mapel: k.mapel.get(u.mapelId)?.nama ?? "-",
      ujian: u.nama,
      tanggal: u.tanggal,
      status: c.status,
      alasan: c.alasan,
      dicatatOleh: c.dicatatOleh,
      diperbaruiPada: c.diperbaruiPada,
      tindakLanjut: t ? { id: t.id, status: t.status, penanggungJawab: k.guru.get(t.penanggungJawabGuruId)?.nama ?? null } : null,
      bolehUbah: a.peran === "ADMIN_IT" || a.mengajar.some((m) => m.mapelId === u.mapelId && m.kelasId === s.kelasId),
    });
  }
  baris.sort((x, y) => y.tanggal.localeCompare(x.tanggal) || x.nama.localeCompare(y.nama, "id"));
  const ujianDalamCakupan = ujian
    .filter((u) => cakupan.semua || [...k.kelas.keys()].some((kid) => dalamCakupan(cakupan, u.mapelId, kid)))
    .map((u) => ({ id: u.id, nama: u.nama, mapel: k.mapel.get(u.mapelId)?.nama ?? "-", tanggal: u.tanggal }));
  // Peserta yang boleh dicatat: hanya siswa aktif di kelas yang diampu (admin: semua). Siswa yang sudah punya catatan tidak diulang.
  const sudah = new Set(catatan.map((c) => `${c.ujianId}::${c.siswaId}`));
  const pesertaDapatDicatat = punyaIzin(a, "ujian:catat")
    ? ujian.map((u) => ({
        ujianId: u.id,
        siswa: [...k.siswa.values()]
          .filter((s) => s.status === "AKTIF" && !sudah.has(`${u.id}::${s.id}`))
          .filter((s) => (a.peran === "ADMIN_IT" ? k.pengampu.some((p) => p.mapelId === u.mapelId && p.kelasId === s.kelasId) : a.mengajar.some((m) => m.mapelId === u.mapelId && m.kelasId === s.kelasId)))
          .sort((x, y) => (k.kelas.get(x.kelasId)?.nama ?? "").localeCompare(k.kelas.get(y.kelasId)?.nama ?? "", "id") || x.nama.localeCompare(y.nama, "id"))
          .map((s) => ({ id: s.id, nama: s.nama, kelas: k.kelas.get(s.kelasId)?.nama ?? "-" })),
      })).filter((x) => x.siswa.length > 0)
    : [];
  return { periode: { id: k.periode.id, label: labelPeriode(k.periode) }, baris, ringkasan, ujian: ujianDalamCakupan, pesertaDapatDicatat };
}

export async function catatUjian(store: ErapStore, a: Aktor, input: { ujianId: string; siswaId: string; status: StatusCatatanUjian; alasan?: unknown }, sekarang = new Date()) {
  wajibIzin(a, "ujian:catat");
  const k = await muatKonteks(store);
  if (!k) throw new GalatLayanan(409, "Periode aktif belum ditetapkan.");
  const u = (await store.daftarUjian(k.periode.id)).find((x) => x.id === input.ujianId);
  const s = k.siswa.get(input.siswaId);
  if (!u || !s) throw new GalatLayanan(404, "Ujian atau siswa tidak ditemukan.");
  if (a.peran !== "ADMIN_IT" && !a.mengajar.some((m) => m.mapelId === u.mapelId && m.kelasId === s.kelasId)) {
    throw new GalatLayanan(403, "Hanya guru pengampu mapel ini yang boleh mencatat.");
  }
  const lama = (await store.daftarCatatanUjian(k.periode.id)).find((c) => c.ujianId === u.id && c.siswaId === s.id);
  if (lama) {
    if (lama.status !== input.status && !bolehUbahCatatan(lama.status, input.status)) throw new GalatLayanan(409, "Perubahan status catatan ujian tidak sah.");
  } else if (input.status !== "BELUM_DIVERIFIKASI" && input.status !== "TIDAK_IKUT") {
    throw new GalatLayanan(400, "Catatan baru harus berstatus Tidak mengikuti ujian atau Belum diverifikasi.");
  }
  const pada = sekarang.toISOString();
  await store.simpanCatatanUjian({
    id: lama?.id ?? randomUUID(),
    ujianId: u.id,
    siswaId: s.id,
    status: input.status,
    alasan: rapikanAlasan(input.alasan) ?? lama?.alasan ?? null,
    dicatatOleh: lama?.dicatatOleh ?? a.nama,
    dicatatPada: lama?.dicatatPada ?? pada,
    diperbaruiPada: pada,
  });
}

/* ------------------------------------------------------------------ tindak lanjut */

function bolehUbahTl(a: Aktor, t: TindakLanjut, k: Konteks): boolean {
  if (a.peran === "ADMIN_IT") return true;
  if (a.guruId && t.penanggungJawabGuruId === a.guruId) return true;
  if (t.dibuatOleh === a.sub) return true;
  const s = k.siswa.get(t.siswaId);
  return Boolean(s && a.kelasWali.includes(s.kelasId));
}

function tlDalamCakupan(a: Aktor, t: TindakLanjut, k: Konteks): boolean {
  if (a.guruId && t.penanggungJawabGuruId === a.guruId) return true;
  const s = k.siswa.get(t.siswaId);
  return Boolean(s && dalamCakupan(cakupanAktor(a), t.mapelId, s.kelasId));
}

export async function daftarTindakLanjut(store: ErapStore, a: Aktor) {
  wajibIzin(a, "tindak_lanjut:lihat");
  const k = await muatKonteks(store);
  if (!k) return { baris: [] };
  const semua = await store.daftarTindakLanjut(k.periode.id);
  const baris = semua
    .filter((t) => tlDalamCakupan(a, t, k))
    .map((t) => ({
      ...t,
      siswa: k.siswa.get(t.siswaId)?.nama ?? "-",
      kelas: k.kelas.get(k.siswa.get(t.siswaId)?.kelasId ?? "")?.nama ?? "-",
      mapel: k.mapel.get(t.mapelId)?.nama ?? "-",
      penanggungJawab: k.guru.get(t.penanggungJawabGuruId)?.nama ?? "-",
      bolehUbah: bolehUbahTl(a, t, k),
    }))
    .sort((x, y) => Number(statusTerbuka(y.status)) - Number(statusTerbuka(x.status)) || y.diperbaruiPada.localeCompare(x.diperbaruiPada));
  return { baris };
}

export async function detailTindakLanjut(store: ErapStore, a: Aktor, id: string) {
  wajibIzin(a, "tindak_lanjut:lihat");
  const k = await muatKonteks(store);
  const t = await store.ambilTindakLanjut(id);
  if (!k || !t || t.periodeId !== k.periode.id || !tlDalamCakupan(a, t, k)) throw new GalatLayanan(404, "Tindak lanjut tidak ditemukan.");
  const s = k.siswa.get(t.siswaId);
  return {
    tindakLanjut: t,
    siswa: s ? { nama: s.nama, nis: s.nis, kelas: k.kelas.get(s.kelasId)?.nama ?? "-" } : null,
    mapel: k.mapel.get(t.mapelId)?.nama ?? "-",
    penanggungJawab: k.guru.get(t.penanggungJawabGuruId)?.nama ?? "-",
    riwayat: await store.riwayatTindakLanjut(id),
    bolehUbah: bolehUbahTl(a, t, k),
  };
}

/** Penanggung jawab yang sah: guru pengampu mapel di kelas siswa atau wali kelasnya (role yang sudah ada). */
export function penanggungJawabSah(k: Konteks, siswaId: string, mapelId: string): string[] {
  const s = k.siswa.get(siswaId);
  if (!s) return [];
  const ids = new Set<string>();
  const p = pengampuUntuk(k, mapelId, s.kelasId);
  if (p) ids.add(p.guruId);
  const w = k.waliPerKelas.get(s.kelasId);
  if (w) ids.add(w);
  return [...ids];
}

export async function buatTindakLanjut(
  store: ErapStore,
  a: Aktor,
  input: {
    sumber: SumberTindakLanjut;
    siswaId: string;
    mapelId: string;
    ujianId?: string | null;
    kategori: KategoriTindakLanjut;
    catatan: unknown;
    rencanaTanggal?: string | null;
    penanggungJawabGuruId?: string | null;
  },
  sekarang = new Date(),
) {
  wajibIzin(a, "tindak_lanjut:buat");
  const galat = periksaBaru(input);
  if (galat) throw new GalatLayanan(400, galat);
  const k = await muatKonteks(store);
  if (!k) throw new GalatLayanan(409, "Periode aktif belum ditetapkan.");
  const s = k.siswa.get(input.siswaId);
  if (!s || s.status !== "AKTIF") throw new GalatLayanan(404, "Siswa tidak ditemukan.");
  if (!dalamCakupan(cakupanAktor(a), input.mapelId, s.kelasId)) throw new GalatLayanan(403, "Siswa/mapel di luar cakupan Anda.");

  // Tindak lanjut hanya bisa dibuat dari data yang terverifikasi.
  if (input.sumber === "BAWAH_AMBANG") {
    const st: StatusKetuntasan = statusKetuntasan(k.nilai.get(kunciNilai(s.id, input.mapelId)), k.ambang.get(input.mapelId));
    if (st !== "DI_BAWAH") throw new GalatLayanan(409, "Nilai siswa ini tidak tercatat di bawah kriteria.");
  } else {
    const c = (await store.daftarCatatanUjian(k.periode.id)).find((x) => x.ujianId === input.ujianId && x.siswaId === s.id);
    if (!c) throw new GalatLayanan(409, "Belum ada catatan ujian untuk siswa ini.");
  }

  const sah = penanggungJawabSah(k, s.id, input.mapelId);
  const pj = input.penanggungJawabGuruId || sah[0];
  if (!pj || !sah.includes(pj)) throw new GalatLayanan(400, "Penanggung jawab harus guru pengampu atau wali kelas siswa.");

  const pada = sekarang.toISOString();
  const t: TindakLanjut = {
    id: randomUUID(),
    periodeId: k.periode.id,
    siswaId: s.id,
    mapelId: input.mapelId,
    ujianId: input.sumber === "CATATAN_UJIAN" ? (input.ujianId ?? null) : null,
    sumber: input.sumber,
    kategori: input.kategori,
    penanggungJawabGuruId: pj,
    catatan: rapikanTeks(input.catatan, 500),
    rencanaTanggal: input.rencanaTanggal || null,
    selesaiTanggal: null,
    status: input.rencanaTanggal ? "DIJADWALKAN" : "PERLU_DITINJAU",
    hasil: null,
    dibuatOleh: a.sub,
    dibuatPada: pada,
    diperbaruiPada: pada,
  };
  await store.simpanTindakLanjut(t, {
    id: randomUUID(), tindakLanjutId: t.id, statusLama: null, statusBaru: t.status, catatan: t.catatan, oleh: a.sub, olehNama: a.nama, pada,
  });
  await store.tambahNotifikasi([
    buatItemNotifikasi({
      eventKey: `tl-baru:${t.id}:${pj}`,
      penerimaGuruId: pj,
      jenis: "TINDAK_LANJUT_DITUGASKAN",
      judul: "Tindak lanjut baru ditugaskan",
      ringkasan: `${k.mapel.get(t.mapelId)?.nama ?? "Mapel"} perlu ditindaklanjuti.`,
      tautan: `/tindak-lanjut/${t.id}`,
      pada,
    }),
  ]);
  return t;
}

export async function ubahTindakLanjut(store: ErapStore, a: Aktor, id: string, p: PerubahanTindakLanjut, sekarang = new Date()) {
  wajibIzin(a, "tindak_lanjut:lihat");
  const k = await muatKonteks(store);
  const t = await store.ambilTindakLanjut(id);
  if (!k || !t || !tlDalamCakupan(a, t, k)) throw new GalatLayanan(404, "Tindak lanjut tidak ditemukan.");
  if (!bolehUbahTl(a, t, k)) throw new GalatLayanan(403, "Anda bukan pembuat, penanggung jawab, atau wali kelas siswa ini.");
  const galat = periksaPerubahan(t, p);
  if (galat) throw new GalatLayanan(400, galat);
  const pada = sekarang.toISOString();
  const baru: TindakLanjut = {
    ...t,
    status: p.status,
    rencanaTanggal: p.rencanaTanggal !== undefined ? p.rencanaTanggal || null : t.rencanaTanggal,
    selesaiTanggal: p.status === "SELESAI" ? (p.selesaiTanggal ?? null) : t.selesaiTanggal,
    hasil: p.hasil !== undefined ? rapikanTeks(p.hasil, 500) || null : t.hasil,
    diperbaruiPada: pada,
  };
  await store.simpanTindakLanjut(baru, {
    id: randomUUID(), tindakLanjutId: t.id, statusLama: t.status, statusBaru: p.status, catatan: rapikanTeks(p.catatan, 300) || null, oleh: a.sub, olehNama: a.nama, pada,
  });
  if (t.penanggungJawabGuruId !== a.guruId) {
    await store.tambahNotifikasi([
      buatItemNotifikasi({
        eventKey: `tl-ubah:${t.id}:${p.status}:${pada}`,
        penerimaGuruId: t.penanggungJawabGuruId,
        jenis: "TINDAK_LANJUT_DIPERBARUI",
        judul: "Status tindak lanjut diperbarui",
        ringkasan: `${k.mapel.get(t.mapelId)?.nama ?? "Mapel"} menjadi ${p.status.replace(/_/g, " ").toLowerCase()}.`,
        tautan: `/tindak-lanjut/${t.id}`,
        pada,
      }),
    ]);
  }
  return baru;
}

/* ------------------------------------------------------------------ klasemen */

export type CakupanKlasemen = "program" | "kelas";

export async function klasemen(
  store: ErapStore,
  a: Aktor,
  opsi: { cakupan?: CakupanKlasemen | string; nilai?: string; tingkat?: string; periodeId?: string },
  sekarang = new Date(),
) {
  wajibIzin(a, "klasemen:lihat");
  const k = await muatKonteks(store, opsi.periodeId);
  if (!k) return null;

  const kelasList = [...k.kelas.values()].sort((x, y) => x.nama.localeCompare(y.nama, "id"));
  const daftarProgram = [...new Set(kelasList.map((x) => x.program))].sort((x, y) => x.localeCompare(y, "id"));

  let cakupan: CakupanKlasemen = opsi.cakupan === "kelas" ? "kelas" : "program";
  let nilaiCakupan = (opsi.nilai ?? "").trim();
  let filterTingkat = (opsi.tingkat ?? "").trim();
  let waliKelasSiswa: string | null = null;

  if (a.peran === "SISWA") {
    const s = a.siswaId ? k.siswa.get(a.siswaId) : undefined;
    if (!s) throw new GalatLayanan(403, "Akun siswa belum tertaut ke data eRapor.");
    const klSiswa = k.kelas.get(s.kelasId);
    if (!klSiswa) throw new GalatLayanan(403, "Kelas siswa belum terdaftar.");
    waliKelasSiswa = k.guru.get(k.waliPerKelas.get(s.kelasId) ?? "")?.nama ?? null;
    if (opsi.cakupan === "kelas") {
      cakupan = "kelas";
      nilaiCakupan = s.kelasId;
    } else {
      cakupan = "program";
      nilaiCakupan = klSiswa.program;
    }
    filterTingkat = "";
  } else if (a.peran === "GURU") {
    // Wali kelas: hanya kelas binaannya (otomatis terpisah per jurusan kelas binaannya).
    cakupan = "kelas";
    if (!a.kelasWali.includes(nilaiCakupan)) nilaiCakupan = a.kelasWali[0] ?? "";
    filterTingkat = "";
  } else {
    if (cakupan === "kelas") {
      if (!k.kelas.has(nilaiCakupan)) nilaiCakupan = kelasList[0]?.id ?? "";
      filterTingkat = "";
    } else {
      if (!daftarProgram.includes(nilaiCakupan)) nilaiCakupan = daftarProgram[0] ?? "";
    }
  }

  const kelasTerpilih = kelasList.filter((kl) => {
    if (cakupan === "kelas") return kl.id === nilaiCakupan;
    if (kl.program !== nilaiCakupan) return false;
    if (filterTingkat && kl.tingkat !== filterTingkat) return false;
    return true;
  });
  const idsKelas = new Set(kelasTerpilih.map((x) => x.id));

  const siswa: SiswaKlasemen[] = [...k.siswa.values()]
    .filter((s) => idsKelas.has(s.kelasId))
    .map((s) => {
      const kl = k.kelas.get(s.kelasId)!;
      return { id: s.id, nama: s.nama, kelasId: s.kelasId, kelasNama: kl.nama, program: kl.program, aktif: s.status === "AKTIF" };
    });
  const mapelWajibPerKelas = new Map<string, string[]>();
  for (const p of k.pengampu) {
    if (!idsKelas.has(p.kelasId) || !k.mapel.get(p.mapelId)?.wajib) continue;
    const arr = mapelWajibPerKelas.get(p.kelasId) ?? [];
    arr.push(p.mapelId);
    mapelWajibPerKelas.set(p.kelasId, arr);
  }
  const hasil = hitungKlasemen({ siswa, mapelWajibPerKelas, nilai: k.nilai });
  const wajibBelumTerkonfirmasi = [...mapelWajibPerKelas.values()].flat().some((m) => !k.mapel.get(m)?.wajibTerkonfirmasi);

  const labelCakupan =
    cakupan === "kelas"
      ? `Kelas ${k.kelas.get(nilaiCakupan)?.nama ?? "-"}`
      : filterTingkat
        ? `Jurusan ${nilaiCakupan} · Tingkat ${filterTingkat}`
        : `Jurusan ${nilaiCakupan || "-"}`;

  const podium = hasil.peringkat.filter((p) => p.peringkat <= 3).slice(0, 3);
  const dasar = {
    periode: { id: k.periode.id, label: labelPeriode(k.periode), mulai: k.periode.mulai, selesai: k.periode.selesai },
    periodeTersedia: k.semuaPeriode.map((p) => ({ id: p.id, label: labelPeriode(p) })),
    rumus: RUMUS_KLASEMEN,
    cakupan,
    nilaiCakupan,
    filterTingkat,
    labelCakupan,
    jumlahDiperingkat: hasil.peringkat.length,
    belumLengkap: hasil.belumLengkap.length,
    tidakAktif: hasil.tidakAktif,
    wajibBelumTerkonfirmasi,
    versi: hasil.versi,
    dihitungPada: sekarang.toISOString(),
  };

  if (a.peran === "SISWA") {
    // Privasi siswa: jangan tampilkan nilai pribadi siswa lain. Hanya tampilkan posisi sendiri & wali kelas.
    const saya = hasil.peringkat.find((p) => p.siswaId === a.siswaId) ?? null;
    const kurang = hasil.belumLengkap.find((b) => b.siswaId === a.siswaId) ?? null;
    return {
      ...dasar,
      pilihan: null,
      podium: [] as readonly BarisKlasemen[],
      daftar: null,
      saya,
      sayaBelumLengkap: kurang ? kurang.kurang : null,
      waliKelas: waliKelasSiswa,
    };
  }

  const tingkatDalamProgram =
    cakupan === "program" && nilaiCakupan
      ? [...new Set(kelasList.filter((x) => x.program === nilaiCakupan).map((x) => x.tingkat))].sort().map((t) => ({ id: t, label: `Tingkat ${t}` }))
      : [];

  const pilihan =
    a.peran === "GURU"
      ? { kelas: kelasList.filter((x) => a.kelasWali.includes(x.id)).map((x) => ({ id: x.id, label: x.nama })), tingkat: [], program: [] }
      : {
          program: daftarProgram.map((p) => ({ id: p, label: p })),
          kelas: kelasList.map((x) => ({ id: x.id, label: `${x.nama} (${x.program})` })),
          tingkat: tingkatDalamProgram,
        };
  return { ...dasar, pilihan, podium, daftar: hasil.peringkat as readonly BarisKlasemen[], saya: null, sayaBelumLengkap: null, waliKelas: null };
}

/* ------------------------------------------------------------------ kalender */

export async function kalender(store: ErapStore, a: Aktor, opsi: { tahun: number; bulan: number; kategori?: string }, sekarang = new Date()) {
  wajibIzin(a, "kalender:lihat");
  const semua = (await store.daftarAgenda()).filter((x) => !x.dibatalkan);
  const kategori = KATEGORI_AGENDA.includes(opsi.kategori as KategoriAgenda) ? (opsi.kategori as KategoriAgenda) : null;
  const terfilter = kategori ? semua.filter((x) => x.kategori === kategori) : semua;
  const hariIni = tanggalJakarta(sekarang);
  return {
    tahun: opsi.tahun,
    bulan: opsi.bulan,
    hariIni,
    kategori,
    bisaKelola: punyaIzin(a, "kalender:kelola"),
    agenda: agendaDalamBulan(terfilter, opsi.tahun, opsi.bulan),
    mendatang: terfilter.filter((x) => x.selesai >= hariIni).sort((x, y) => x.mulai.localeCompare(y.mulai)).slice(0, 5),
  };
}

const TANGGAL_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function simpanAgendaKalender(
  store: ErapStore,
  a: Aktor,
  input: { id?: string; judul: string; kategori: string; mulai: string; selesai?: string; keterangan?: string | null },
) {
  wajibIzin(a, "kalender:kelola");
  const judul = input.judul.trim();
  if (judul.length < 2 || judul.length > 140) throw new GalatLayanan(400, "Judul agenda harus 2–140 karakter.");
  if (!KATEGORI_AGENDA.includes(input.kategori as KategoriAgenda)) throw new GalatLayanan(400, "Kategori agenda tidak sah.");
  const mulai = input.mulai.trim();
  const selesai = (input.selesai?.trim() || mulai);
  if (!TANGGAL_RE.test(mulai) || !TANGGAL_RE.test(selesai)) throw new GalatLayanan(400, "Format tanggal harus YYYY-MM-DD.");
  if (selesai < mulai) throw new GalatLayanan(400, "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.");
  const aktif = (await store.daftarPeriode()).find((p) => p.aktif);
  const periodeId = aktif?.id ?? "aktif";
  const id = input.id?.trim() || `ag_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const agenda = {
    id,
    periodeId,
    judul,
    kategori: input.kategori as KategoriAgenda,
    mulai,
    selesai,
    keterangan: input.keterangan?.trim() ? input.keterangan.trim() : null,
    dibatalkan: false,
    sumber: `eRapor (${a.nama})`,
  };
  await store.simpanAgenda(agenda);
  return agenda;
}

export async function hapusAgendaKalender(store: ErapStore, a: Aktor, id: string) {
  wajibIzin(a, "kalender:kelola");
  const bersih = id.trim();
  if (!bersih) throw new GalatLayanan(400, "ID agenda wajib diisi.");
  const ok = await store.hapusAgenda(bersih);
  if (!ok) throw new GalatLayanan(404, "Agenda tidak ditemukan.");
  return { ok: true };
}

/* ------------------------------------------------------------------ nilai */

export async function lembarNilai(store: ErapStore, a: Aktor, mapelId: string, kelasId: string) {
  wajibIzin(a, "nilai:input");
  if (!a.mengajar.some((m) => m.mapelId === mapelId && m.kelasId === kelasId)) throw new GalatLayanan(403, "Anda tidak mengampu mapel ini di kelas tersebut.");
  const k = await muatKonteks(store);
  if (!k) throw new GalatLayanan(409, "Periode aktif belum ditetapkan.");
  const siswa = siswaAktifKelas(k, kelasId);
  const amb = k.ambang.get(mapelId) ?? null;
  return {
    periode: { id: k.periode.id, label: labelPeriode(k.periode) },
    mapel: k.mapel.get(mapelId)?.nama ?? "-",
    kelas: k.kelas.get(kelasId)?.nama ?? "-",
    ambang: amb ? { nilai: amb.nilai, istilah: amb.istilah } : null,
    terkunci: nilaiTerkunci(statusRapor(k, kelasId)),
    baris: siswa.map((s) => {
      const n = k.nilai.get(kunciNilai(s.id, mapelId));
      return { siswaId: s.id, nis: s.nis, nama: s.nama, nilaiAkhir: n?.nilaiAkhir ?? null, status: n?.status ?? null, ketuntasan: statusKetuntasan(n, amb ?? undefined) };
    }),
    riwayat: (await store.riwayatNilai(k.periode.id, mapelId, siswa.map((s) => s.id))).slice(0, 20).map((r) => ({
      ...r, nama: k.siswa.get(r.siswaId)?.nama ?? "-",
    })),
  };
}

export async function simpanNilai(
  store: ErapStore,
  a: Aktor,
  input: { mapelId: string; kelasId: string; status: "DRAF" | "FINAL"; entri: readonly { siswaId: string; nilaiAkhir: number | null }[] },
  sekarang = new Date(),
) {
  wajibIzin(a, "nilai:input");
  if (!a.mengajar.some((m) => m.mapelId === input.mapelId && m.kelasId === input.kelasId)) throw new GalatLayanan(403, "Anda tidak mengampu mapel ini di kelas tersebut.");
  const k = await muatKonteks(store);
  if (!k) throw new GalatLayanan(409, "Periode aktif belum ditetapkan.");
  if (nilaiTerkunci(statusRapor(k, input.kelasId))) throw new GalatLayanan(409, "Rapor kelas sudah diajukan; nilai terkunci.");
  const sah = new Set(siswaAktifKelas(k, input.kelasId).map((s) => s.id));
  const perubahan = [];
  for (const e of input.entri) {
    if (!sah.has(e.siswaId)) throw new GalatLayanan(400, "Ada siswa yang bukan anggota aktif kelas ini.");
    if (e.nilaiAkhir !== null && !nilaiSah(e.nilaiAkhir)) throw new GalatLayanan(400, "Nilai harus angka 0 sampai 100.");
    if (input.status === "FINAL" && e.nilaiAkhir === null) throw new GalatLayanan(400, "Nilai kosong tidak bisa ditetapkan final.");
    perubahan.push({ siswaId: e.siswaId, nilaiAkhir: e.nilaiAkhir === null ? null : bulatkan2(e.nilaiAkhir), status: input.status });
  }
  const berubah = await store.simpanNilai(k.periode.id, input.mapelId, perubahan, { sub: a.sub, nama: a.nama }, sekarang.toISOString());
  return { berubah };
}

/* ------------------------------------------------------------------ rapor kelas */

function kesiapanKelas(k: Konteks, kelasId: string) {
  const siswa = siswaAktifKelas(k, kelasId).map((s) => s.id);
  const mapel = k.pengampu.filter((p) => p.kelasId === kelasId);
  let total = 0;
  let final = 0;
  const perMapel = mapel.map((p) => {
    const l = hitungKelengkapan(siswa, p.mapelId, k.nilai);
    total += l.total;
    final += l.final;
    return { mapelId: p.mapelId, mapel: k.mapel.get(p.mapelId)?.nama ?? "-", guru: k.guru.get(p.guruId)?.nama ?? "-", ...l, persen: persen(l.final, l.total) };
  });
  return { total, final, persen: persen(final, total), lengkap: total > 0 && final === total, perMapel };
}

export async function daftarRaporKelas(store: ErapStore, a: Aktor) {
  if (!(punyaIzin(a, "rapor:ajukan") || punyaIzin(a, "rapor:tinjau") || a.peran === "ADMIN_IT")) throw new GalatLayanan(403, "Akses ditolak untuk peran Anda.");
  const [k, versi] = await Promise.all([muatKonteksRapor(store), store.versiData()]);
  if (!k) return { versi, periode: null, alasanKosong: "PERIODE_BELUM_AKTIF" as const, kelas: [] };
  const feedback = await store.daftarFeedbackRapor(k.periode.id);
  const kelasIds = a.peran === "GURU" ? a.kelasWali : [...k.kelas.keys()];
  const kelas = kelasIds
    .map((id) => k.kelas.get(id))
    .filter((x): x is Kelas => Boolean(x))
    .sort((x, y) => x.nama.localeCompare(y.nama, "id"))
    .map((kl) => {
      const siap = kesiapanKelas(k, kl.id);
      return {
        kelasId: kl.id,
        kelas: kl.nama,
        program: kl.program,
        jumlahSiswaAktif: siswaAktifKelas(k, kl.id).length,
        wali: k.guru.get(k.waliPerKelas.get(kl.id) ?? "")?.nama ?? null,
        status: statusRapor(k, kl.id),
        kesiapan: siap,
        riwayat: feedback.filter((f) => f.kelasId === kl.id),
      };
    });
  return {
    versi,
    periode: { id: k.periode.id, label: labelPeriode(k.periode) },
    alasanKosong: kelas.length === 0 ? ("DATA_KOSONG" as const) : null,
    kelas,
  };
}

export async function aksiRapor(store: ErapStore, a: Aktor, input: { kelasId: string; aksi: AksiRapor; catatan?: unknown }, sekarang = new Date()) {
  const k = await muatKonteksRapor(store);
  if (!k) throw new GalatLayanan(409, "Periode aktif belum ditetapkan.");
  if (!k.kelas.has(input.kelasId)) throw new GalatLayanan(404, "Kelas tidak ditemukan.");
  const aturan = aturanAksi(input.aksi);
  let pelaku: "WALI" | "KEPALA_SEKOLAH";
  if (aturan.oleh === "WALI") {
    if (!adalahWali(a) || !a.kelasWali.includes(input.kelasId)) throw new GalatLayanan(403, "Hanya wali kelas ini yang boleh melakukan langkah ini.");
    pelaku = "WALI";
  } else {
    if (!punyaIzin(a, "rapor:tinjau")) throw new GalatLayanan(403, "Hanya Kepala Sekolah yang meninjau rapor.");
    pelaku = "KEPALA_SEKOLAH";
  }
  const catatan = rapikanTeks(input.catatan, 500);
  const status = statusRapor(k, input.kelasId);
  const galat = periksaAksiRapor(status, input.aksi, pelaku, { nilaiLengkap: kesiapanKelas(k, input.kelasId).lengkap, catatan });
  if (galat) throw new GalatLayanan(409, galat);
  const pada = sekarang.toISOString();
  const feedbackId = randomUUID();
  const namaKelas = k.kelas.get(input.kelasId)?.nama ?? "kelas";
  const waliGuruId = k.waliPerKelas.get(input.kelasId) ?? null;

  await store.simpanRaporKelas(
    { periodeId: k.periode.id, kelasId: input.kelasId, status: aturan.ke, diperbaruiPada: pada },
    { id: feedbackId, periodeId: k.periode.id, kelasId: input.kelasId, aksi: input.aksi, statusBaru: aturan.ke, catatan: catatan || null, oleh: a.sub, olehNama: a.nama, olehPeran: a.peran, pada },
    input.aksi === "TERBITKAN" ? siswaAktifKelas(k, input.kelasId).map((s) => s.id) : [],
  );

  const notifList: Notifikasi[] = [];
  if (input.aksi === "AJUKAN") {
    notifList.push(
      buatItemNotifikasi({
        eventKey: `rapor:${feedbackId}:AJUKAN`,
        penerimaPeran: "KEPALA_SEKOLAH",
        jenis: "RAPOR_DIAJUKAN",
        judul: `Rapor ${namaKelas} diajukan`,
        ringkasan: `${a.nama} mengajukan rapor kelas ${namaKelas} untuk ditinjau.`,
        tautan: "/rapor",
        pada,
      }),
    );
  } else if (input.aksi === "MINTA_REVISI" && waliGuruId) {
    notifList.push(
      buatItemNotifikasi({
        eventKey: `rapor:${feedbackId}:MINTA_REVISI`,
        penerimaGuruId: waliGuruId,
        jenis: "RAPOR_REVISI",
        judul: `Revisi rapor ${namaKelas}`,
        ringkasan: `Kepala Sekolah meminta revisi pada rapor kelas ${namaKelas}.`,
        tautan: "/rapor",
        pada,
      }),
    );
  } else if (input.aksi === "SETUJUI" && waliGuruId) {
    notifList.push(
      buatItemNotifikasi({
        eventKey: `rapor:${feedbackId}:SETUJUI`,
        penerimaGuruId: waliGuruId,
        jenis: "RAPOR_DISETUJUI",
        judul: `Rapor ${namaKelas} disetujui`,
        ringkasan: `Rapor kelas ${namaKelas} telah disetujui dan siap diterbitkan.`,
        tautan: "/rapor",
        pada,
      }),
    );
  } else if (input.aksi === "TERBITKAN") {
    for (const s of siswaAktifKelas(k, input.kelasId)) {
      notifList.push(
        buatItemNotifikasi({
          eventKey: `rapor:${feedbackId}:TERBIT:${s.id}`,
          penerimaSiswaId: s.id,
          jenis: "RAPOR_TERBIT",
          judul: `Rapor ${labelPeriode(k.periode)} telah terbit`,
          ringkasan: `Rapor kelas ${namaKelas} sudah diterbitkan. Buka halaman Rapor saya untuk melihat hasil.`,
          tautan: "/saya",
          pada,
        }),
      );
    }
  }
  if (notifList.length) await store.tambahNotifikasi(notifList);
  return { status: aturan.ke };
}

/* ------------------------------------------------------------------ ambang (admin) */

export async function aturAmbang(store: ErapStore, a: Aktor, input: { mapelId: string; nilai: unknown; istilah: unknown; sumber: unknown }) {
  wajibIzin(a, "ambang:atur");
  const k = await muatKonteks(store);
  if (!k) throw new GalatLayanan(409, "Periode aktif belum ditetapkan.");
  if (!k.mapel.has(input.mapelId)) throw new GalatLayanan(404, "Mapel tidak ditemukan.");
  if (!nilaiSah(input.nilai)) throw new GalatLayanan(400, "Ambang harus angka 0 sampai 100.");
  if (input.istilah !== "KKM" && input.istilah !== "KKTP") throw new GalatLayanan(400, "Pilih istilah KKM atau KKTP sesuai aturan sekolah.");
  const sumber = rapikanTeks(input.sumber, 200);
  if (!sumber) throw new GalatLayanan(400, "Tulis dasar penetapan (mis. nomor SK atau notulen rapat).");
  await store.simpanAmbang({ periodeId: k.periode.id, mapelId: input.mapelId, istilah: input.istilah, nilai: bulatkan2(input.nilai), sumber }, a.nama);
}

/* ------------------------------------------------------------------ siswa: nilai sendiri */

export async function nilaiSaya(store: ErapStore, a: Aktor) {
  wajibIzin(a, "nilai_saya:lihat");
  const [siswaList, versi, periodeAll, mapelAll, kelasAll, guruAll] = await Promise.all([
    store.daftarSiswa(),
    store.versiData(),
    store.daftarPeriode(),
    store.daftarMapel(),
    store.daftarKelas(),
    store.daftarGuru(),
  ]);
  const siswa = siswaList.find((s) => s.id === a.siswaId);
  if (!siswa) throw new GalatLayanan(403, "Akun siswa belum tertaut ke data eRapor.");
  const periodeList = periodeAll.slice().sort((x, y) => x.mulai.localeCompare(y.mulai));
  const mapel = new Map(mapelAll.map((m) => [m.id, m]));
  const kelas = new Map(kelasAll.map((kl) => [kl.id, kl]));
  const guru = new Map(guruAll.map((g) => [g.id, g]));
  const klSiswa = kelas.get(siswa.kelasId) ?? null;

  const pAktif = periodeList.find((p) => p.aktif) ?? periodeList[periodeList.length - 1] ?? null;
  let waliKelas: string | null = null;
  let peringkatJurusan: {
    periodeLabel: string;
    program: string;
    peringkat: number | null;
    jumlahDiperingkat: number;
    rataRata: number | null;
    belumLengkap: number | null;
  } | null = null;

  if (pAktif) {
    const [waliList, pengampuAktif, nilaiAktif] = await Promise.all([
      store.daftarWali(pAktif.id),
      store.daftarPengampu(pAktif.id),
      store.daftarNilai(pAktif.id),
    ]);
    const waliId = waliList.find((w) => w.kelasId === siswa.kelasId)?.guruId ?? null;
    waliKelas = waliId ? (guru.get(waliId)?.nama ?? null) : null;

    if (klSiswa) {
      const kelasSejurusan = new Set(kelasAll.filter((kl) => kl.program === klSiswa.program).map((kl) => kl.id));
      const siswaSejurusan: SiswaKlasemen[] = siswaList
        .filter((s) => kelasSejurusan.has(s.kelasId))
        .map((s) => {
          const kl = kelas.get(s.kelasId)!;
          return { id: s.id, nama: s.nama, kelasId: s.kelasId, kelasNama: kl.nama, program: kl.program, aktif: s.status === "AKTIF" };
        });
      const mapelWajibPerKelas = new Map<string, string[]>();
      for (const p of pengampuAktif) {
        if (!kelasSejurusan.has(p.kelasId) || !mapel.get(p.mapelId)?.wajib) continue;
        const arr = mapelWajibPerKelas.get(p.kelasId) ?? [];
        arr.push(p.mapelId);
        mapelWajibPerKelas.set(p.kelasId, arr);
      }
      const nilaiMap = new Map(nilaiAktif.map((n) => [kunciNilai(n.siswaId, n.mapelId), n]));
      const hKlasemen = hitungKlasemen({ siswa: siswaSejurusan, mapelWajibPerKelas, nilai: nilaiMap });
      const sayaRank = hKlasemen.peringkat.find((p) => p.siswaId === siswa.id) ?? null;
      const sayaKurang = hKlasemen.belumLengkap.find((b) => b.siswaId === siswa.id) ?? null;
      peringkatJurusan = {
        periodeLabel: labelPeriode(pAktif),
        program: klSiswa.program,
        peringkat: sayaRank?.peringkat ?? null,
        jumlahDiperingkat: hKlasemen.peringkat.length,
        rataRata: sayaRank?.rataRata ?? null,
        belumLengkap: sayaKurang ? sayaKurang.kurang : null,
      };
    }
  }

  const hasil = [];
  for (const p of periodeList) {
    const [anggota, publikasi] = await Promise.all([store.daftarAnggotaRapor(p.id, siswa.id), store.daftarRaporKelas(p.id)]);
    const kelasId = anggota.find((x) => x.siswaId === siswa.id)?.kelasId ?? (p.aktif ? siswa.kelasId : null);
    const rapor = publikasi.find((r) => r.kelasId === kelasId);
    const terbit = rapor?.status === "TERBIT";
    if (!terbit) {
      hasil.push({ periode: { id: p.id, label: labelPeriode(p) }, terbit: false, nilai: [], rataRata: null });
      continue;
    }
    const ambang = new Map((await store.daftarAmbang(p.id)).map((x) => [x.mapelId, x]));
    const nilai = (await store.daftarNilai(p.id)).filter((n) => n.siswaId === siswa.id && n.status === "FINAL");
    const baris = nilai
      .map((n) => {
        const m = mapel.get(n.mapelId);
        const amb = ambang.get(n.mapelId);
        return { mapel: m?.nama ?? "-", urutan: m?.urutan ?? 99, nilai: n.nilaiAkhir, ambang: amb?.nilai ?? null, istilah: amb?.istilah ?? null, ketuntasan: statusKetuntasan(n, amb) };
      })
      .sort((x, y) => x.urutan - y.urutan);
    const sah = baris.filter((b) => nilaiSah(b.nilai)).map((b) => b.nilai as number);
    hasil.push({
      periode: { id: p.id, label: labelPeriode(p) },
      terbit: true,
      nilai: baris,
      rataRata: rataRataNilai(sah),
    });
  }
  return {
    versi,
    siswa: {
      id: siswa.id,
      nama: siswa.nama,
      nis: siswa.nis,
      kelas: klSiswa?.nama ?? "-",
      program: klSiswa?.program ?? "-",
      waliKelas,
    },
    peringkatJurusan,
    periode: hasil,
  };
}

/* ------------------------------------------------------------------ dasbor */

function rataNilaiFinal(nilai: Iterable<Nilai>): number | null {
  const sah: number[] = [];
  for (const x of nilai) {
    if (x.status === "FINAL" && nilaiSah(x.nilaiAkhir)) sah.push(x.nilaiAkhir);
  }
  return rataRataNilai(sah);
}

export async function ringkasanDasbor(
  store: ErapStore,
  a: Aktor,
  sekarang = new Date(),
  filter: { periodeId?: string; kelasId?: string } = {},
) {
  const [k, versi, semuaNotif] = await Promise.all([
    muatKonteks(store, filter.periodeId),
    store.versiData(),
    store.daftarNotifikasi(a),
  ]);
  const notifSaya = semuaNotif.filter((n) => notifikasiUntukAktor(n, a));
  const notifikasiBelumDibaca = notifSaya.filter((n) => n.dibacaPada === null).length;
  if (!k) {
    return {
      versi,
      periode: null,
      peran: a.peran,
      cakupanLabel: "-",
      notifikasiBelumDibaca,
      isDataUji: false,
      opsiPeriode: [] as { id: string; label: string; aktif: boolean }[],
      opsiKelas: [] as { id: string; nama: string }[],
      filterKelasId: null as string | null,
      diperbarui: sekarang.toISOString(),
    };
  }
  const isDataUji =
    k.periode.id.startsWith("uji-") ||
    (process.env.NODE_ENV !== "production" && process.env.ERAPORT_LOCAL_DEMO === "1");
  const opsiPeriode = k.semuaPeriode
    .slice()
    .sort((x, y) => y.mulai.localeCompare(x.mulai))
    .map((p) => ({ id: p.id, label: labelPeriode(p), aktif: p.aktif }));
  const semuaKelasSorted = [...k.kelas.values()].sort((x, y) => x.nama.localeCompare(y.nama, "id"));
  const filterKelasId = filter.kelasId && k.kelas.has(filter.kelasId) ? filter.kelasId : null;
  const bawahSemua = a.peran === "SISWA" ? [] : await hitungBawahAmbang(k, a);
  const bawah = filterKelasId ? bawahSemua.filter((b) => b.kelasId === filterKelasId) : bawahSemua;
  const ujian = a.peran === "SISWA" ? null : await daftarCatatanUjian(store, a);
  const tl = a.peran === "SISWA" ? null : await daftarTindakLanjut(store, a);
  const feedbackTerbaru = punyaIzin(a, "feedback:lihat")
    ? (await store.daftarFeedback(k.periode.id))
        .filter((f) => feedbackDalamCakupan(a, f))
        .slice(0, 4)
        .map((f) => ({
          id: f.id,
          subjek: f.subjek,
          status: f.status,
          pengirimNama: f.pengirimNama,
          kelas: f.kelasId ? (k.kelas.get(f.kelasId)?.nama ?? null) : null,
          diperbaruiPada: f.diperbaruiPada,
        }))
    : [];
  const mapelDiajar = new Set(k.pengampu.map((p) => p.mapelId));
  const tanpaAmbang = [...mapelDiajar].filter((m) => !k.ambang.has(m)).map((m) => k.mapel.get(m)?.nama ?? m);
  const cakupanLabel =
    a.peran === "ADMIN_IT" || a.peran === "KEPALA_SEKOLAH" || a.peran === "BK"
      ? filterKelasId
        ? `Kelas ${k.kelas.get(filterKelasId)?.nama ?? filterKelasId}`
        : "Seluruh sekolah"
      : a.peran === "GURU"
        ? a.kelasWali.length
          ? `${a.mengajar.length} mapel/kelas diampu · Wali ${a.kelasWali.length} kelas`
          : `${a.mengajar.length} mapel/kelas diampu`
        : "Data pribadi siswa";

  const dasar = {
    versi,
    periode: { id: k.periode.id, label: labelPeriode(k.periode) },
    peran: a.peran,
    cakupanLabel,
    isDataUji,
    opsiPeriode,
    opsiKelas: semuaKelasSorted.map((kl) => ({ id: kl.id, nama: kl.nama })),
    filterKelasId,
    notifikasiBelumDibaca,
    feedbackTerbaru,
    diperbarui: sekarang.toISOString(),
    bawahAmbang: { jumlahSiswa: new Set(bawah.map((b) => b.siswaId)).size, jumlahEntri: bawah.length },
    ujian: ujian ? ujian.ringkasan : null,
    tindakLanjut: tl
      ? {
          terbuka: tl.baris.filter((t) => statusTerbuka(t.status)).length,
          selesai: tl.baris.filter((t) => t.status === "SELESAI").length,
          untukSaya: a.guruId ? tl.baris.filter((t) => t.penanggungJawabGuruId === a.guruId && statusTerbuka(t.status)).length : 0,
          terbaru: tl.baris.slice(0, 5).map((t) => ({ id: t.id, siswa: t.siswa, mapel: t.mapel, status: t.status, diperbaruiPada: t.diperbaruiPada })),
        }
      : null,
  };

  const kelasList = filterKelasId ? semuaKelasSorted.filter((kl) => kl.id === filterKelasId) : semuaKelasSorted;
  if (a.peran === "ADMIN_IT" || a.peran === "KEPALA_SEKOLAH") {
    const semuaSiswaTercakup = [...k.siswa.values()].filter((s) => !filterKelasId || s.kelasId === filterKelasId);
    const siswaAktif = semuaSiswaTercakup.filter((s) => s.status === "AKTIF");
    const siswaNonaktif = semuaSiswaTercakup.length - siswaAktif.length;
    const kelengkapan = kelasList.map((kl) => ({ kelasId: kl.id, kelas: kl.nama, program: kl.program, status: statusRapor(k, kl.id), ...kesiapanKelas(k, kl.id), perMapel: undefined }));
    const idsAktif = new Set(siswaAktif.map((s) => s.id));
    const tren = [];
    for (const p of k.semuaPeriode.slice().sort((x, y) => x.mulai.localeCompare(y.mulai))) {
      const nSemua = p.id === k.periode.id ? [...k.nilai.values()] : await store.daftarNilai(p.id);
      const nTercakup = filterKelasId ? nSemua.filter((x) => idsAktif.has(x.siswaId)) : nSemua;
      tren.push({ periode: labelPeriode(p), rata: rataNilaiFinal(nTercakup) });
    }
    const perKelas = kelasList.map((kl) => {
      const ids = new Set(siswaAktif.filter((s) => s.kelasId === kl.id).map((s) => s.id));
      return { kelasId: kl.id, label: kl.nama, rata: rataNilaiFinal([...k.nilai.values()].filter((n) => ids.has(n.siswaId))) };
    });
    const perProgram = [...new Set(kelasList.map((x) => x.program))].map((prog) => {
      const kids = new Set(kelasList.filter((x) => x.program === prog).map((x) => x.id));
      const ids = new Set(siswaAktif.filter((s) => kids.has(s.kelasId)).map((s) => s.id));
      return { label: prog, rata: rataNilaiFinal([...k.nilai.values()].filter((n) => ids.has(n.siswaId))) };
    });
    const perMapel = [...mapelDiajar].map((mid) => {
      const n = [...k.nilai.values()].filter((x) => x.mapelId === mid && idsAktif.has(x.siswaId));
      const amb = k.ambang.get(mid);
      const final = n.filter((x) => x.status === "FINAL" && nilaiSah(x.nilaiAkhir));
      const tuntas = amb ? final.filter((x) => statusKetuntasan(x, amb) === "TUNTAS").length : null;
      return { label: k.mapel.get(mid)?.nama ?? mid, rata: rataNilaiFinal(n), persenTuntas: tuntas === null ? null : persen(tuntas, final.length), istilah: amb?.istilah ?? null };
    });
    const nilaiFinalAktif = [...k.nilai.values()].filter(
      (x) => idsAktif.has(x.siswaId) && x.status === "FINAL" && nilaiSah(x.nilaiAkhir),
    );
    const distribusiNilai = [
      { rentang: "< 70", jumlah: nilaiFinalAktif.filter((x) => (x.nilaiAkhir ?? 0) < 70).length },
      { rentang: "70–79", jumlah: nilaiFinalAktif.filter((x) => (x.nilaiAkhir ?? 0) >= 70 && (x.nilaiAkhir ?? 0) < 80).length },
      { rentang: "80–89", jumlah: nilaiFinalAktif.filter((x) => (x.nilaiAkhir ?? 0) >= 80 && (x.nilaiAkhir ?? 0) < 90).length },
      { rentang: "90–100", jumlah: nilaiFinalAktif.filter((x) => (x.nilaiAkhir ?? 0) >= 90).length },
    ];
    return {
      ...dasar,
      hitungan: { kelas: kelasList.length, siswaAktif: siswaAktif.length, siswaNonaktif, guru: k.guru.size, mapel: mapelDiajar.size },
      kelengkapan,
      ambang: { ditetapkan: mapelDiajar.size - tanpaAmbang.length, belum: tanpaAmbang.length, tanpaAmbang },
      capaian: { perKelas, perProgram, perMapel, tren, distribusiNilai },
      raporMenunggu: kelengkapan.filter((x) => x.status === "DIAJUKAN").length,
    };
  }

  if (a.peran === "GURU") {
    const mengajar = a.mengajar.map((m) => {
      const ids = siswaAktifKelas(k, m.kelasId).map((s) => s.id);
      const l = hitungKelengkapan(ids, m.mapelId, k.nilai);
      return {
        mapelId: m.mapelId,
        kelasId: m.kelasId,
        mapel: k.mapel.get(m.mapelId)?.nama ?? "-",
        kelas: k.kelas.get(m.kelasId)?.nama ?? "-",
        ...l,
        persen: persen(l.final, l.total),
        terkunci: nilaiTerkunci(statusRapor(k, m.kelasId)),
        ambang: k.ambang.get(m.mapelId) ? { nilai: k.ambang.get(m.mapelId)!.nilai, istilah: k.ambang.get(m.mapelId)!.istilah } : null,
      };
    });
    const wali = a.kelasWali.map((kid) => ({ kelasId: kid, kelas: k.kelas.get(kid)?.nama ?? "-", status: statusRapor(k, kid), ...kesiapanKelas(k, kid) }));
    return { ...dasar, mengajar, wali, tautan: { guruTertaut: a.guruId !== null } };
  }

  // BK: baca saja, sesuai matriks Humanis. Cakupan operasional BK di eRapor perlu dikonfirmasi sekolah.
  return { ...dasar, tautan: { guruTertaut: a.guruId !== null } };
}

export async function daftarAmbangMapel(store: ErapStore, a: Aktor) {
  wajibIzin(a, "ambang:atur");
  const k = await muatKonteks(store);
  if (!k) return { periode: null, mapel: [] };
  const diajar = new Set(k.pengampu.map((p) => p.mapelId));
  return {
    periode: { id: k.periode.id, label: labelPeriode(k.periode) },
    mapel: [...k.mapel.values()]
      .filter((m) => diajar.has(m.id))
      .sort((x, y) => x.urutan - y.urutan || x.nama.localeCompare(y.nama, "id"))
      .map((m) => ({ id: m.id, nama: m.nama, kelompok: m.kelompok, wajib: m.wajib, wajibTerkonfirmasi: m.wajibTerkonfirmasi, ambang: k.ambang.get(m.id) ?? null })),
  };
}

/* ------------------------------------------------------------------ feedback dua arah */

export async function daftarFeedback(store: ErapStore, a: Aktor) {
  wajibIzin(a, "feedback:lihat");
  const [k, versi] = await Promise.all([muatKonteks(store), store.versiData()]);
  if (!k) return { versi, periode: null, utas: [], pilihanKelas: [], pilihanMapel: [], pilihanGuru: [] };
  const semua = (await store.daftarFeedback(k.periode.id)).filter((u) => feedbackDalamCakupan(a, u));
  const utas = await Promise.all(
    semua.map(async (u) => {
      const [balasan, riwayat] = await Promise.all([store.daftarBalasanFeedback(u.id), store.riwayatFeedback(u.id)]);
      return {
        ...u,
        kelasNama: u.kelasId ? (k.kelas.get(u.kelasId)?.nama ?? null) : null,
        mapelNama: u.mapelId ? (k.mapel.get(u.mapelId)?.nama ?? null) : null,
        penerimaGuruNama: u.penerimaGuruId ? (k.guru.get(u.penerimaGuruId)?.nama ?? null) : null,
        balasan,
        riwayat,
      };
    }),
  );
  const pilihanKelas =
    a.peran === "KEPALA_SEKOLAH"
      ? [...k.kelas.values()].sort((x, y) => x.nama.localeCompare(y.nama, "id")).map((x) => ({ id: x.id, label: x.nama }))
      : [...new Set([...a.kelasWali, ...a.mengajar.map((m) => m.kelasId)])]
          .map((id) => k.kelas.get(id))
          .filter((x): x is Kelas => Boolean(x))
          .sort((x, y) => x.nama.localeCompare(y.nama, "id"))
          .map((x) => ({ id: x.id, label: x.nama }));
  const pilihanMapel =
    a.peran === "KEPALA_SEKOLAH"
      ? [...k.mapel.values()].sort((x, y) => x.urutan - y.urutan).map((x) => ({ id: x.id, label: x.nama }))
      : [...new Set(a.mengajar.map((m) => m.mapelId))]
          .map((id) => k.mapel.get(id))
          .filter((x): x is Mapel => Boolean(x))
          .sort((x, y) => x.urutan - y.urutan)
          .map((x) => ({ id: x.id, label: x.nama }));
  const pilihanGuru =
    a.peran === "KEPALA_SEKOLAH"
      ? [...k.guru.values()].sort((x, y) => x.nama.localeCompare(y.nama, "id")).map((g) => ({ id: g.id, label: g.nama }))
      : [];
  return {
    versi,
    periode: { id: k.periode.id, label: labelPeriode(k.periode) },
    utas,
    pilihanKelas,
    pilihanMapel,
    pilihanGuru,
  };
}

export async function buatFeedback(
  store: ErapStore,
  a: Aktor,
  input: { kategori: unknown; subjek: unknown; isi: unknown; kelasId?: string | null; mapelId?: string | null; penerimaGuruId?: string | null },
  sekarang = new Date(),
) {
  wajibIzin(a, "feedback:kirim");
  const k = await muatKonteks(store);
  if (!k) throw new GalatLayanan(409, "Periode aktif belum ditetapkan.");
  const penerimaGuruId = a.peran === "KEPALA_SEKOLAH" ? (input.penerimaGuruId || null) : null;
  const galat = validasiBuatFeedback({
    kategori: input.kategori,
    subjek: input.subjek,
    isi: input.isi,
    peranPengirim: a.peran,
    penerimaGuruId,
  });
  if (galat) throw new GalatLayanan(400, galat);
  if (penerimaGuruId && !k.guru.has(penerimaGuruId)) throw new GalatLayanan(404, "Guru penerima tidak ditemukan.");
  const kelasId = input.kelasId || null;
  const mapelId = input.mapelId || null;
  if (kelasId && !k.kelas.has(kelasId)) throw new GalatLayanan(404, "Kelas tidak ditemukan.");
  if (mapelId && !k.mapel.has(mapelId)) throw new GalatLayanan(404, "Mapel tidak ditemukan.");
  if (a.peran === "GURU" && kelasId && !a.kelasWali.includes(kelasId) && !a.mengajar.some((m) => m.kelasId === kelasId)) {
    throw new GalatLayanan(403, "Kelas tersebut di luar penugasan Anda.");
  }

  const pada = sekarang.toISOString();
  const id = randomUUID();
  const utas: FeedbackUtas = {
    id,
    periodeId: k.periode.id,
    kelasId,
    mapelId,
    kategori: input.kategori as KategoriFeedback,
    subjek: rapikanTeksFeedback(input.subjek, 140),
    pengirimSub: a.sub,
    pengirimNama: a.nama,
    pengirimPeran: a.peran,
    pengirimGuruId: a.guruId,
    penerimaPeran: a.peran === "KEPALA_SEKOLAH" ? "GURU" : "KEPALA_SEKOLAH",
    penerimaGuruId,
    status: "BARU",
    dibuatPada: pada,
    diperbaruiPada: pada,
  };
  const balasan: BalasanFeedback = {
    id: randomUUID(),
    feedbackId: id,
    isi: String(input.isi).trim().slice(0, 2000),
    olehSub: a.sub,
    olehNama: a.nama,
    olehPeran: a.peran,
    pada,
  };
  const riwayat: RiwayatFeedback = {
    id: randomUUID(),
    feedbackId: id,
    statusLama: null,
    statusBaru: "BARU",
    catatan: `Utas dibuka oleh ${a.nama}`,
    olehSub: a.sub,
    olehNama: a.nama,
    olehPeran: a.peran,
    pada,
  };
  await store.simpanFeedback(utas, balasan, riwayat);
  await store.tambahNotifikasi([
    buatItemNotifikasi({
      eventKey: `fb-baru:${id}`,
      penerimaPeran: a.peran === "KEPALA_SEKOLAH" ? null : "KEPALA_SEKOLAH",
      penerimaGuruId: a.peran === "KEPALA_SEKOLAH" ? penerimaGuruId : null,
      jenis: "FEEDBACK_BARU",
      judul: `Feedback baru: ${utas.subjek}`,
      ringkasan: `${a.nama} mengirim feedback baru${kelasId ? ` (${k.kelas.get(kelasId)?.nama ?? "kelas"})` : ""}.`,
      tautan: "/feedback",
      pada,
    }),
  ]);
  return utas;
}

export async function balasAtauUbahFeedback(
  store: ErapStore,
  a: Aktor,
  id: string,
  input: { isi?: unknown; status?: unknown },
  sekarang = new Date(),
) {
  wajibIzin(a, "feedback:lihat");
  const utas = await store.ambilFeedback(id);
  if (!utas || !feedbackDalamCakupan(a, utas)) throw new GalatLayanan(404, "Feedback tidak ditemukan.");

  const isi = typeof input.isi === "string" ? input.isi.trim() : "";
  if (isi.length > 2000) throw new GalatLayanan(400, "Isi balasan maksimal 2000 karakter.");
  const statusDiminta = typeof input.status === "string" && input.status.trim() ? input.status.trim() : null;
  if (!isi && !statusDiminta) throw new GalatLayanan(400, "Tulis balasan atau pilih perubahan status.");

  let statusBaru: StatusFeedback = utas.status;
  if (statusDiminta) {
    if (!STATUS_FEEDBACK.includes(statusDiminta as StatusFeedback)) throw new GalatLayanan(400, "Status feedback tidak dikenal.");
    statusBaru = statusDiminta as StatusFeedback;
    if (!bolehUbahStatusFeedback(a.peran, utas.status, statusBaru)) {
      throw new GalatLayanan(403, "Peran Anda tidak diizinkan mengubah status ke tahap tersebut.");
    }
  } else if (isi && utas.status === "BARU" && a.sub !== utas.pengirimSub) {
    statusBaru = "DIBALAS";
  }

  const pada = sekarang.toISOString();
  const baru: FeedbackUtas = { ...utas, status: statusBaru, diperbaruiPada: pada };
  const balasan: BalasanFeedback | null = isi
    ? { id: randomUUID(), feedbackId: utas.id, isi, olehSub: a.sub, olehNama: a.nama, olehPeran: a.peran, pada }
    : null;
  const riwayat: RiwayatFeedback = {
    id: randomUUID(),
    feedbackId: utas.id,
    statusLama: utas.status,
    statusBaru,
    catatan: isi ? "Balasan ditambahkan" : `Status diubah menjadi ${statusBaru.replace(/_/g, " ").toLowerCase()}`,
    olehSub: a.sub,
    olehNama: a.nama,
    olehPeran: a.peran,
    pada,
  };
  await store.tambahBalasanFeedback(baru, balasan, riwayat);

  // Kirim notifikasi ke pihak lawan
  const dariPengirimUtas = a.sub === utas.pengirimSub;
  const penerimaPeran: Peran | null =
    a.peran === "GURU" ? "KEPALA_SEKOLAH" : null;
  const penerimaGuruId: string | null =
    a.peran === "KEPALA_SEKOLAH" ? (utas.pengirimGuruId ?? utas.penerimaGuruId) : null;
  const penerimaSub: string | null =
    a.peran === "KEPALA_SEKOLAH" && !penerimaGuruId && !dariPengirimUtas ? utas.pengirimSub : null;

  if (penerimaPeran || penerimaGuruId || penerimaSub) {
    await store.tambahNotifikasi([
      buatItemNotifikasi({
        eventKey: `fb-upd:${utas.id}:${riwayat.id}`,
        penerimaPeran,
        penerimaGuruId,
        penerimaSub,
        jenis: "FEEDBACK_BALASAN",
        judul: `Pembaruan feedback: ${utas.subjek}`,
        ringkasan: `${a.nama} ${isi ? "menambahkan balasan" : `mengubah status menjadi ${statusBaru.replace(/_/g, " ").toLowerCase()}`}.`,
        tautan: "/feedback",
        pada,
      }),
    ]);
  }
  return baru;
}

/* ------------------------------------------------------------------ notifikasi (read-only pada GET) */

export async function daftarNotifikasiAktor(store: ErapStore, a: Aktor, sekarang = new Date()) {
  wajibIzin(a, "notifikasi:lihat");
  const [semua, versi] = await Promise.all([store.daftarNotifikasi(a), store.versiData()]);
  const milik = semua.filter((n) => notifikasiUntukAktor(n, a));
  const belumDibaca = milik.filter((n) => n.dibacaPada === null).length;
  return {
    versi,
    belumDibaca,
    total: milik.length,
    item: milik.slice(0, 60),
    diperbarui: sekarang.toISOString(),
  };
}

export async function tandaiNotifikasi(
  store: ErapStore,
  a: Aktor,
  input: { ids?: string[]; semua?: boolean },
  sekarang = new Date(),
) {
  wajibIzin(a, "notifikasi:lihat");
  const semua = (await store.daftarNotifikasi(a)).filter((n) => notifikasiUntukAktor(n, a) && n.dibacaPada === null);
  const sahIds = new Set(semua.map((n) => n.id));
  const target = input.semua ? [...sahIds] : (input.ids ?? []).filter((id) => sahIds.has(id));
  const pada = sekarang.toISOString();
  const berubah = target.length ? await store.tandaiNotifikasiDibaca(target, pada) : 0;
  return { ditandai: berubah, belumDibaca: Math.max(0, semua.length - berubah) };
}

/* ------------------------------------------------------------------ leger nilai & cetak PDF draf */

export async function legerKelas(store: ErapStore, a: Aktor, opsi: { kelasId?: string; periodeId?: string }) {
  wajibIzin(a, "leger:lihat");
  const [k, versi] = await Promise.all([muatKonteksRapor(store, opsi.periodeId), store.versiData()]);
  if (!k) return { versi, periode: null, periodeTersedia: [], kelasTersedia: [], kelas: null, statusRapor: "DRAF" as StatusRapor, mapel: [], barisSiswa: [] };

  const kelasList = [...k.kelas.values()]
    .filter((kl) => (a.peran === "GURU" ? a.kelasWali.includes(kl.id) : true))
    .sort((x, y) => x.nama.localeCompare(y.nama, "id"));
  const terpilih = kelasList.find((kl) => kl.id === opsi.kelasId) ?? kelasList[0] ?? null;
  if (!terpilih) {
    return { versi, periode: { id: k.periode.id, label: labelPeriode(k.periode) }, periodeTersedia: k.semuaPeriode.map((p) => ({ id: p.id, label: labelPeriode(p) })), kelasTersedia: [], kelas: null, statusRapor: "DRAF" as StatusRapor, mapel: [], barisSiswa: [] };
  }

  const mapelIds = [...new Set(k.pengampu.filter((p) => p.kelasId === terpilih.id).map((p) => p.mapelId))];
  const mapel = mapelIds
    .map((id) => k.mapel.get(id))
    .filter((m): m is Mapel => Boolean(m))
    .sort((x, y) => x.urutan - y.urutan || x.nama.localeCompare(y.nama, "id"))
    .map((m) => ({
      id: m.id,
      nama: m.nama,
      wajib: m.wajib,
      ambang: k.ambang.get(m.id)?.nilai ?? null,
      istilah: k.ambang.get(m.id)?.istilah ?? null,
    }));

  const barisSiswa = siswaAktifKelas(k, terpilih.id)
    .sort((x, y) => x.nama.localeCompare(y.nama, "id"))
    .map((s) => {
      const nilaiMap: Record<string, { nilai: number | null; status: "DRAF" | "FINAL" | null; ketuntasan: StatusKetuntasan }> = {};
      const finalVals: number[] = [];
      let bawahAmbang = 0;
      for (const m of mapel) {
        const n = k.nilai.get(kunciNilai(s.id, m.id));
        const st = statusKetuntasan(n, k.ambang.get(m.id));
        nilaiMap[m.id] = { nilai: n?.nilaiAkhir ?? null, status: n?.status ?? null, ketuntasan: st };
        if (n?.status === "FINAL" && nilaiSah(n.nilaiAkhir)) finalVals.push(n.nilaiAkhir);
        if (st === "DI_BAWAH") bawahAmbang++;
      }
      return {
        siswaId: s.id,
        nis: s.nis,
        nama: s.nama,
        nilai: nilaiMap,
        rataRataFinal: rataRataNilai(finalVals),
        jumlahFinal: finalVals.length,
        bawahAmbang,
      };
    });

  return {
    versi,
    periode: { id: k.periode.id, label: labelPeriode(k.periode) },
    periodeTersedia: k.semuaPeriode.map((p) => ({ id: p.id, label: labelPeriode(p) })),
    kelasTersedia: kelasList.map((kl) => ({ id: kl.id, label: kl.nama })),
    kelas: { id: terpilih.id, nama: terpilih.nama, program: terpilih.program, wali: k.guru.get(k.waliPerKelas.get(terpilih.id) ?? "")?.nama ?? null },
    statusRapor: statusRapor(k, terpilih.id),
    mapel,
    barisSiswa,
  };
}

export async function dataCetakRaporSiswa(
  store: ErapStore,
  a: Aktor,
  opsi: { siswaId?: string; periodeId?: string },
  sekarang = new Date(),
) {
  wajibIzin(a, "rapor:cetak");
  const k = await muatKonteksRapor(store, opsi.periodeId);
  if (!k) throw new GalatLayanan(409, "Periode belum tersedia.");
  const targetId = a.peran === "SISWA" ? (a.siswaId ?? "") : (opsi.siswaId ?? "");
  if (!targetId) throw new GalatLayanan(400, "Siswa belum ditentukan.");
  if (a.peran === "SISWA" && targetId !== a.siswaId) throw new GalatLayanan(403, "Anda hanya boleh mengunduh rapor milik sendiri.");
  const siswa = k.siswa.get(targetId);
  if (!siswa) throw new GalatLayanan(404, "Siswa tidak ditemukan.");
  if (a.peran === "GURU" && !a.kelasWali.includes(siswa.kelasId)) {
    throw new GalatLayanan(403, "Hanya wali kelas siswa ini yang boleh mencetak rapornya.");
  }
  if (!k.periode.aktif && !k.siswaTerarsip.has(siswa.id)) {
    throw new GalatLayanan(409, "Kelas asal belum terkonfirmasi untuk periode ini. Periksa arsip penerbitan rapor.");
  }
  const stRapor = statusRapor(k, siswa.kelasId);
  if (stRapor !== "TERBIT") {
    throw new GalatLayanan(409, "Rapor belum diterbitkan. Pratinjau dan unduh PDF hanya tersedia setelah status TERBIT.");
  }

  const kl = k.kelas.get(siswa.kelasId);
  const mapelIds = [...new Set(k.pengampu.filter((p) => p.kelasId === siswa.kelasId).map((p) => p.mapelId))];
  const baris = mapelIds
    .map((mid) => {
      const m = k.mapel.get(mid);
      const amb = k.ambang.get(mid);
      const n = k.nilai.get(kunciNilai(siswa.id, mid));
      const finalNilai = n && n.status === "FINAL" ? n : undefined;
      return {
        urutan: m?.urutan ?? 99,
        mapel: m?.nama ?? "-",
        kelompok: m?.kelompok ?? "-",
        nilai: finalNilai?.nilaiAkhir ?? null,
        ambang: amb?.nilai ?? null,
        istilah: amb?.istilah ?? null,
        ketuntasan: statusKetuntasan(finalNilai, amb),
      };
    })
    .sort((x, y) => x.urutan - y.urutan || x.mapel.localeCompare(y.mapel, "id"))
    .map(({ mapel, kelompok, nilai, ambang, istilah, ketuntasan }) => ({ mapel, kelompok, nilai, ambang, istilah, ketuntasan }));
  const sah = baris.filter((b) => nilaiSah(b.nilai)).map((b) => b.nilai as number);
  return {
    nis: siswa.nis,
    nama: siswa.nama,
    kelas: kl?.nama ?? "-",
    program: kl?.program ?? "-",
    periodeId: k.periode.id,
    periodeLabel: labelPeriode(k.periode),
    statusRapor: LABEL_STATUS_RAPOR[stRapor],
    rataRata: rataRataNilai(sah),
    baris,
    dicetakPada: sekarang.toISOString(),
  };
}

/* ------------------------------------------------------------------ ruang kelas */

export async function daftarRuangKelas(
  store: ErapStore,
  a: Aktor,
  filter: { periodeId?: string; q?: string; tingkat?: string; program?: string } = {},
) {
  wajibIzin(a, "kelas:lihat");
  const [semuaPeriode, semuaKelas, semuaSiswa, semuaGuru, versi] = await Promise.all([
    store.daftarPeriode(),
    store.daftarKelas(),
    store.daftarSiswa(),
    store.daftarGuru(),
    store.versiData(),
  ]);
  const periode = filter.periodeId
    ? semuaPeriode.find((p) => p.id === filter.periodeId) ?? null
    : semuaPeriode.find((p) => p.aktif) ?? null;

  const opsiPeriode = semuaPeriode
    .slice()
    .sort((x, y) => y.mulai.localeCompare(x.mulai))
    .map((p) => ({ id: p.id, label: labelPeriode(p), aktif: p.aktif }));

  const opsiTingkat = [...new Set(semuaKelas.map((k) => k.tingkat))].sort();
  const opsiProgram = [...new Set(semuaKelas.map((k) => k.program))].sort((x, y) => x.localeCompare(y, "id"));
  const daftarGuru = semuaGuru
    .slice()
    .sort((x, y) => x.nama.localeCompare(y.nama, "id"))
    .map((g) => ({ id: g.id, nama: g.nama, username: g.username, nip: g.nip }));

  if (!periode) {
    return {
      versi,
      periode: null,
      alasanKosong: "PERIODE_BELUM_AKTIF" as const,
      bisaKelola: punyaIzin(a, "kelas:kelola"),
      opsiPeriode,
      opsiTingkat,
      opsiProgram,
      daftarGuru,
      ringkasan: { totalKelas: semuaKelas.length, totalSiswaAktif: semuaSiswa.filter((s) => s.status === "AKTIF").length, sudahAdaWali: 0, belumAdaWali: semuaKelas.length },
      kelas: [],
    };
  }

  const [waliList, raporList] = await Promise.all([store.daftarWali(periode.id), store.daftarRaporKelas(periode.id)]);
  const guruMap = new Map(semuaGuru.map((g) => [g.id, g]));
  const waliMap = new Map(waliList.map((w) => [w.kelasId, w]));
  const raporMap = new Map(raporList.map((r) => [r.kelasId, r.status]));

  const qLower = (filter.q ?? "").trim().toLowerCase();
  const tingkatFilter = (filter.tingkat ?? "").trim();
  const programFilter = (filter.program ?? "").trim();

  const semuaItem = semuaKelas
    .slice()
    .sort((x, y) => x.nama.localeCompare(y.nama, "id"))
    .map((kl) => {
      const siswaKelas = semuaSiswa.filter((s) => s.kelasId === kl.id);
      const jumlahSiswaAktif = siswaKelas.filter((s) => s.status === "AKTIF").length;
      const w = waliMap.get(kl.id);
      const g = w ? guruMap.get(w.guruId) : null;
      return {
        id: kl.id,
        nama: kl.nama,
        tingkat: kl.tingkat,
        program: kl.program,
        periodeId: periode.id,
        periodeLabel: labelPeriode(periode),
        jumlahSiswaAktif,
        jumlahSiswaTotal: siswaKelas.length,
        wali: g
          ? {
              guruId: g.id,
              nama: g.nama,
              username: g.username,
              nip: g.nip,
              ditetapkanOleh: w?.ditetapkanOleh ?? null,
              ditetapkanPada: w?.ditetapkanPada ?? null,
            }
          : null,
        statusRapor: raporMap.get(kl.id) ?? ("DRAF" as StatusRapor),
      };
    });

  const terfilter = semuaItem.filter((kl) => {
    if (tingkatFilter && kl.tingkat !== tingkatFilter) return false;
    if (programFilter && kl.program !== programFilter) return false;
    if (qLower) {
      const cocokNama = kl.nama.toLowerCase().includes(qLower);
      const cocokProg = kl.program.toLowerCase().includes(qLower);
      const cocokWali = kl.wali?.nama.toLowerCase().includes(qLower) ?? false;
      if (!cocokNama && !cocokProg && !cocokWali) return false;
    }
    return true;
  });

  const sudahAdaWali = semuaItem.filter((x) => x.wali !== null).length;

  return {
    versi,
    periode: { id: periode.id, label: labelPeriode(periode), aktif: periode.aktif },
    alasanKosong: semuaItem.length === 0 ? ("DATA_KOSONG" as const) : null,
    bisaKelola: punyaIzin(a, "kelas:kelola"),
    opsiPeriode,
    opsiTingkat,
    opsiProgram,
    daftarGuru,
    ringkasan: {
      totalKelas: semuaItem.length,
      totalSiswaAktif: semuaSiswa.filter((s) => s.status === "AKTIF").length,
      sudahAdaWali,
      belumAdaWali: semuaItem.length - sudahAdaWali,
    },
    kelas: terfilter,
  };
}

export async function detailRuangKelas(store: ErapStore, a: Aktor, kelasId: string, periodeId?: string) {
  wajibIzin(a, "kelas:lihat");
  const [semuaPeriode, semuaKelas, semuaSiswa, semuaGuru, semuaMapel, riwayatPindah] = await Promise.all([
    store.daftarPeriode(),
    store.daftarKelas(),
    store.daftarSiswa(),
    store.daftarGuru(),
    store.daftarMapel(),
    store.daftarRiwayatPerpindahan(kelasId),
  ]);
  const kl = semuaKelas.find((k) => k.id === kelasId);
  if (!kl) throw new GalatLayanan(404, "Kelas tidak ditemukan.");
  const periode = periodeId
    ? semuaPeriode.find((p) => p.id === periodeId) ?? null
    : semuaPeriode.find((p) => p.aktif) ?? null;

  const guruMap = new Map(semuaGuru.map((g) => [g.id, g]));
  const kelasMap = new Map(semuaKelas.map((k) => [k.id, k]));
  const mapelMap = new Map(semuaMapel.map((m) => [m.id, m]));
  const siswaMap = new Map(semuaSiswa.map((s) => [s.id, s]));

  const [waliList, pengampuList, riwayatPenugasan] = periode
    ? await Promise.all([
        store.daftarWali(periode.id),
        store.daftarPengampu(periode.id),
        store.daftarRiwayatPenugasan(periode.id, kelasId),
      ])
    : [[], [], []];

  const waliRow = waliList.find((w) => w.kelasId === kelasId);
  const waliGuru = waliRow ? guruMap.get(waliRow.guruId) : null;

  const siswaKelas = semuaSiswa
    .filter((s) => s.kelasId === kelasId)
    .sort((x, y) => x.nama.localeCompare(y.nama, "id"));

  return {
    periode: periode ? { id: periode.id, label: labelPeriode(periode) } : null,
    bisaKelola: punyaIzin(a, "kelas:kelola"),
    kelas: {
      ...kl,
      wali: waliGuru
        ? {
            guruId: waliGuru.id,
            nama: waliGuru.nama,
            username: waliGuru.username,
            nip: waliGuru.nip,
            ditetapkanOleh: waliRow?.ditetapkanOleh ?? null,
            ditetapkanPada: waliRow?.ditetapkanPada ?? null,
          }
        : null,
    },
    siswa: siswaKelas,
    pengampu: pengampuList
      .filter((p) => p.kelasId === kelasId)
      .map((p) => ({
        mapelId: p.mapelId,
        mapelNama: mapelMap.get(p.mapelId)?.nama ?? "-",
        guruId: p.guruId,
        guruNama: guruMap.get(p.guruId)?.nama ?? "-",
        ditetapkanOleh: p.ditetapkanOleh ?? null,
        ditetapkanPada: p.ditetapkanPada ?? null,
      })),
    kelasLain: semuaKelas
      .filter((x) => x.id !== kelasId)
      .sort((x, y) => x.nama.localeCompare(y.nama, "id"))
      .map((x) => ({ id: x.id, nama: x.nama, program: x.program })),
    daftarGuru: semuaGuru
      .slice()
      .sort((x, y) => x.nama.localeCompare(y.nama, "id"))
      .map((g) => ({ id: g.id, nama: g.nama, username: g.username, nip: g.nip })),
    riwayatPerpindahan: riwayatPindah.slice(0, 50).map((r) => ({
      ...r,
      siswaNama: siswaMap.get(r.siswaId)?.nama ?? "-",
      siswaNis: siswaMap.get(r.siswaId)?.nis ?? "-",
      dariKelasNama: kelasMap.get(r.dariKelasId)?.nama ?? "-",
      keKelasNama: kelasMap.get(r.keKelasId)?.nama ?? "-",
    })),
    riwayatPenugasan: riwayatPenugasan.slice(0, 50).map((r) => ({
      ...r,
      kelasNama: kelasMap.get(r.kelasId)?.nama ?? "-",
      mapelNama: r.mapelId ? (mapelMap.get(r.mapelId)?.nama ?? "-") : null,
      guruLamaNama: r.guruLamaId ? (guruMap.get(r.guruLamaId)?.nama ?? "-") : null,
      guruBaruNama: r.guruBaruId ? (guruMap.get(r.guruBaruId)?.nama ?? "-") : null,
    })),
  };
}

export async function simpanRuangKelas(
  store: ErapStore,
  a: Aktor,
  input: { id?: string; nama: unknown; tingkat: unknown; program: unknown },
): Promise<Kelas> {
  wajibIzin(a, "kelas:kelola");
  const nama = rapikanTeks(input.nama, 60);
  const tingkat = rapikanTeks(input.tingkat, 20).toUpperCase();
  const program = rapikanTeks(input.program, 60);
  if (!nama) throw new GalatLayanan(400, "Nama kelas wajib diisi.");
  if (!tingkat) throw new GalatLayanan(400, "Tingkat kelas wajib diisi (mis. X, XI, XII).");
  if (!program) throw new GalatLayanan(400, "Jurusan / program keahlian wajib diisi.");
  const semua = await store.daftarKelas();
  const duplikat = semua.find((k) => k.nama.toLowerCase() === nama.toLowerCase() && k.id !== input.id);
  if (duplikat) throw new GalatLayanan(409, `Kelas "${nama}" sudah terdaftar.`);
  if (input.id && !semua.some((k) => k.id === input.id)) throw new GalatLayanan(404, "Kelas tidak ditemukan.");
  return store.simpanKelas({ id: input.id, nama, tingkat, program });
}

export async function ubahStatusSiswa(
  store: ErapStore,
  a: Aktor,
  input: { siswaId: unknown; status: unknown },
): Promise<Siswa> {
  wajibIzin(a, "kelas:kelola");
  const siswaId = rapikanTeks(input.siswaId, 80);
  const statusRaw = rapikanTeks(input.status, 20).toUpperCase();
  if (!siswaId) throw new GalatLayanan(400, "Siswa wajib dipilih.");
  if (statusRaw !== "AKTIF" && statusRaw !== "NONAKTIF" && statusRaw !== "PINDAH") {
    throw new GalatLayanan(400, "Status siswa harus AKTIF, NONAKTIF, atau PINDAH.");
  }
  const updated = await store.ubahStatusSiswa(siswaId, statusRaw);
  if (!updated) throw new GalatLayanan(404, "Siswa tidak ditemukan.");
  return updated;
}

export async function pindahkanSiswa(
  store: ErapStore,
  a: Aktor,
  input: { siswaId: unknown; keKelasId: unknown; alasan: unknown; periodeId?: string },
  sekarang = new Date(),
) {
  wajibIzin(a, "kelas:kelola");
  const siswaId = rapikanTeks(input.siswaId, 80);
  const keKelasId = rapikanTeks(input.keKelasId, 80);
  const alasan = rapikanTeks(input.alasan, 300);
  if (!siswaId || !keKelasId) throw new GalatLayanan(400, "Siswa dan kelas tujuan wajib dipilih.");
  if (!alasan) throw new GalatLayanan(400, "Alasan perpindahan kelas wajib diisi agar histori tercatat.");
  const [semuaPeriode, semuaKelas, semuaSiswa] = await Promise.all([
    store.daftarPeriode(),
    store.daftarKelas(),
    store.daftarSiswa(),
  ]);
  const periode = input.periodeId
    ? semuaPeriode.find((p) => p.id === input.periodeId)
    : semuaPeriode.find((p) => p.aktif);
  if (!periode) throw new GalatLayanan(409, "Periode aktif belum ditetapkan.");
  const siswa = semuaSiswa.find((s) => s.id === siswaId);
  if (!siswa) throw new GalatLayanan(404, "Siswa tidak ditemukan.");
  if (!semuaKelas.some((k) => k.id === keKelasId)) throw new GalatLayanan(404, "Kelas tujuan tidak ditemukan.");
  if (siswa.kelasId === keKelasId) throw new GalatLayanan(400, "Siswa sudah berada di kelas tujuan tersebut.");

  return store.pindahSiswaKelas({
    periodeId: periode.id,
    siswaId,
    keKelasId,
    alasan,
    olehSub: a.sub,
    olehNama: a.nama,
    pada: sekarang.toISOString(),
  });
}

/* ------------------------------------------------------------------ penugasan guru & wali kelas */

export async function daftarPenugasan(store: ErapStore, a: Aktor, periodeId?: string) {
  wajibIzin(a, "penugasan:kelola");
  const [semuaPeriode, semuaGuru, semuaKelas, semuaMapel, versi] = await Promise.all([
    store.daftarPeriode(),
    store.daftarGuru(),
    store.daftarKelas(),
    store.daftarMapel(),
    store.versiData(),
  ]);
  const periode = periodeId
    ? semuaPeriode.find((p) => p.id === periodeId) ?? null
    : semuaPeriode.find((p) => p.aktif) ?? null;

  const opsiPeriode = semuaPeriode
    .slice()
    .sort((x, y) => y.mulai.localeCompare(x.mulai))
    .map((p) => ({ id: p.id, label: labelPeriode(p), aktif: p.aktif }));

  if (!periode) {
    return {
      versi,
      periode: null,
      alasanKosong: "PERIODE_BELUM_AKTIF" as const,
      opsiPeriode,
      guru: semuaGuru.map((g) => ({ ...g, jumlahKelasWali: 0, jumlahMapelDiampu: 0 })),
      kelas: semuaKelas,
      mapel: semuaMapel,
      wali: [],
      pengampu: [],
      riwayat: [],
    };
  }

  const [waliList, pengampuList, riwayatList] = await Promise.all([
    store.daftarWali(periode.id),
    store.daftarPengampu(periode.id),
    store.daftarRiwayatPenugasan(periode.id),
  ]);
  const guruMap = new Map(semuaGuru.map((g) => [g.id, g]));
  const kelasMap = new Map(semuaKelas.map((k) => [k.id, k]));
  const mapelMap = new Map(semuaMapel.map((m) => [m.id, m]));

  return {
    versi,
    periode: { id: periode.id, label: labelPeriode(periode), aktif: periode.aktif },
    alasanKosong: null,
    opsiPeriode,
    guru: semuaGuru
      .slice()
      .sort((x, y) => x.nama.localeCompare(y.nama, "id"))
      .map((g) => ({
        ...g,
        jumlahKelasWali: waliList.filter((w) => w.guruId === g.id).length,
        jumlahMapelDiampu: pengampuList.filter((p) => p.guruId === g.id).length,
      })),
    kelas: semuaKelas.slice().sort((x, y) => x.nama.localeCompare(y.nama, "id")),
    mapel: semuaMapel,
    wali: waliList.map((w) => ({
      ...w,
      kelasNama: kelasMap.get(w.kelasId)?.nama ?? "-",
      guruNama: guruMap.get(w.guruId)?.nama ?? "-",
      guruUsername: guruMap.get(w.guruId)?.username ?? null,
    })),
    pengampu: pengampuList.map((p) => ({
      ...p,
      kelasNama: kelasMap.get(p.kelasId)?.nama ?? "-",
      mapelNama: mapelMap.get(p.mapelId)?.nama ?? "-",
      guruNama: guruMap.get(p.guruId)?.nama ?? "-",
      guruUsername: guruMap.get(p.guruId)?.username ?? null,
    })),
    riwayat: riwayatList.slice(0, 60).map((r) => ({
      ...r,
      kelasNama: kelasMap.get(r.kelasId)?.nama ?? "-",
      mapelNama: r.mapelId ? (mapelMap.get(r.mapelId)?.nama ?? "-") : null,
      guruLamaNama: r.guruLamaId ? (guruMap.get(r.guruLamaId)?.nama ?? "-") : null,
      guruBaruNama: r.guruBaruId ? (guruMap.get(r.guruBaruId)?.nama ?? "-") : null,
    })),
  };
}

export async function kelolaGuru(
  store: ErapStore,
  a: Aktor,
  input: { id?: string; username?: unknown; nip?: unknown; nama: unknown },
): Promise<Guru> {
  wajibIzin(a, "penugasan:kelola");
  const nama = rapikanTeks(input.nama, 120);
  const username = rapikanTeks(input.username, 80).toLowerCase() || null;
  const nip = rapikanTeks(input.nip, 40) || null;
  if (!nama) throw new GalatLayanan(400, "Nama guru wajib diisi.");
  if (!username && !nip) throw new GalatLayanan(400, "Username SSO Humanis atau NIP wajib diisi agar tertaut tanpa duplikat.");
  const semua = await store.daftarGuru();
  if (username && semua.some((g) => g.username?.toLowerCase() === username && g.id !== input.id)) {
    throw new GalatLayanan(409, `Username SSO "${username}" sudah tertaut ke guru lain.`);
  }
  if (nip && semua.some((g) => g.nip?.toLowerCase() === nip.toLowerCase() && g.id !== input.id)) {
    throw new GalatLayanan(409, `NIP "${nip}" sudah tertaut ke guru lain.`);
  }
  if (input.id && !semua.some((g) => g.id === input.id)) throw new GalatLayanan(404, "Data guru tidak ditemukan.");
  return store.simpanGuru({ id: input.id, username, nip, nama });
}

export async function tetapkanWaliKelas(
  store: ErapStore,
  a: Aktor,
  input: { periodeId?: string; kelasId: unknown; guruId?: unknown; catatan?: unknown },
  sekarang = new Date(),
) {
  wajibIzin(a, "penugasan:kelola");
  const kelasId = rapikanTeks(input.kelasId, 80);
  const guruId = input.guruId ? rapikanTeks(input.guruId, 80) : null;
  const catatan = rapikanTeks(input.catatan, 300) || null;
  if (!kelasId) throw new GalatLayanan(400, "Kelas wajib dipilih.");
  const [semuaPeriode, semuaKelas, semuaGuru] = await Promise.all([
    store.daftarPeriode(),
    store.daftarKelas(),
    store.daftarGuru(),
  ]);
  const periode = input.periodeId
    ? semuaPeriode.find((p) => p.id === input.periodeId)
    : semuaPeriode.find((p) => p.aktif);
  if (!periode) throw new GalatLayanan(409, "Periode belum ditetapkan.");
  if (!semuaKelas.some((k) => k.id === kelasId)) throw new GalatLayanan(404, "Kelas tidak ditemukan.");
  if (guruId && !semuaGuru.some((g) => g.id === guruId)) throw new GalatLayanan(404, "Guru tidak ditemukan.");

  const riwayat = await store.simpanWali({
    periodeId: periode.id,
    kelasId,
    guruId,
    catatan,
    olehSub: a.sub,
    olehNama: a.nama,
    pada: sekarang.toISOString(),
  });
  return { periodeId: periode.id, kelasId, guruId, riwayat };
}

export async function kelolaPengampu(
  store: ErapStore,
  a: Aktor,
  input: { aksi: "tetapkan" | "hapus"; periodeId?: string; mapelId: unknown; kelasId: unknown; guruId?: unknown; catatan?: unknown },
  sekarang = new Date(),
) {
  wajibIzin(a, "penugasan:kelola");
  const mapelId = rapikanTeks(input.mapelId, 80);
  const kelasId = rapikanTeks(input.kelasId, 80);
  const guruId = rapikanTeks(input.guruId, 80);
  const catatan = rapikanTeks(input.catatan, 300) || null;
  if (!mapelId || !kelasId) throw new GalatLayanan(400, "Mapel dan kelas wajib dipilih.");
  const [semuaPeriode, semuaKelas, semuaMapel, semuaGuru] = await Promise.all([
    store.daftarPeriode(),
    store.daftarKelas(),
    store.daftarMapel(),
    store.daftarGuru(),
  ]);
  const periode = input.periodeId
    ? semuaPeriode.find((p) => p.id === input.periodeId)
    : semuaPeriode.find((p) => p.aktif);
  if (!periode) throw new GalatLayanan(409, "Periode belum ditetapkan.");
  if (!semuaKelas.some((k) => k.id === kelasId)) throw new GalatLayanan(404, "Kelas tidak ditemukan.");
  if (!semuaMapel.some((m) => m.id === mapelId)) throw new GalatLayanan(404, "Mata pelajaran tidak ditemukan.");

  if (input.aksi === "hapus") {
    const riwayat = await store.hapusPengampu({
      periodeId: periode.id,
      mapelId,
      kelasId,
      catatan,
      olehSub: a.sub,
      olehNama: a.nama,
      pada: sekarang.toISOString(),
    });
    return { periodeId: periode.id, mapelId, kelasId, riwayat };
  }

  if (!guruId || !semuaGuru.some((g) => g.id === guruId)) throw new GalatLayanan(404, "Guru pengampu tidak ditemukan.");
  const riwayat = await store.simpanPengampu({
    periodeId: periode.id,
    mapelId,
    kelasId,
    guruId,
    catatan,
    olehSub: a.sub,
    olehNama: a.nama,
    pada: sekarang.toISOString(),
  });
  return { periodeId: periode.id, mapelId, kelasId, guruId, riwayat };
}

export async function sinkronSiswaDariMaster(
  store: ErapStore,
  items: readonly SinkronSiswaItem[],
): Promise<HasilSinkronSiswa> {
  return store.sinkronSiswaMassal(items);
}

export { KATEGORI_FEEDBACK, STATUS_FEEDBACK };
