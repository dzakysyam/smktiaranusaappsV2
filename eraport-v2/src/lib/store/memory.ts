import type { BalasanFeedback, FeedbackUtas, RiwayatFeedback } from "@/domain/feedback";
import type { Agenda } from "@/domain/kalender";
import { kunciNilai, type Ambang, type Nilai } from "@/domain/nilai";
import type { Notifikasi } from "@/domain/notifikasi";
import type { FeedbackRapor, RaporKelas } from "@/domain/rapor";
import type { RiwayatTindakLanjut, TindakLanjut } from "@/domain/tindak-lanjut";
import type { CatatanUjian, Ujian } from "@/domain/ujian";
import { pecahNamaKelas } from "@/lib/impor/eraport-lama";
import type {
  AnggotaRapor,
  ErapStore,
  Guru,
  HasilSinkronSiswa,
  JadwalPelajaran,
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

export type DataAwal = {
  periode?: Periode[];
  kelas?: Kelas[];
  guru?: Guru[];
  mapel?: Mapel[];
  siswa?: Siswa[];
  pengampu?: Pengampu[];
  wali?: Wali[];
  ambang?: Ambang[];
  nilai?: Nilai[];
  ujian?: Ujian[];
  catatanUjian?: CatatanUjian[];
  tindakLanjut?: TindakLanjut[];
  riwayatTindakLanjut?: RiwayatTindakLanjut[];
  agenda?: Agenda[];
  anggotaRapor?: AnggotaRapor[];
  raporKelas?: RaporKelas[];
  feedbackUtas?: FeedbackUtas[];
  balasanFeedback?: BalasanFeedback[];
  riwayatFeedback?: RiwayatFeedback[];
  notifikasi?: Notifikasi[];
  jadwal?: JadwalPelajaran[];
  riwayatPerpindahan?: RiwayatPerpindahanSiswa[];
  riwayatPenugasan?: RiwayatPenugasan[];
};

let urut = 0;
const idBaru = (awalan: string) => `${awalan}_${Date.now().toString(36)}${(urut++).toString(36)}`;

/** Store di memori: untuk uji otomatis dan pengembangan lokal tanpa database (mulai kosong). */
export class MemoryStore implements ErapStore {
  readonly jenis = "memory" as const;
  private versi = 1;
  private periode: Periode[];
  private kelas: Kelas[];
  private guru: Guru[];
  private mapel: Mapel[];
  private siswa: Siswa[];
  private pengampu: Pengampu[];
  private wali: Wali[];
  private ambang = new Map<string, Ambang>();
  private nilai = new Map<string, Nilai>();
  private riwayatN: RiwayatNilai[] = [];
  private ujian: Ujian[];
  private catatan = new Map<string, CatatanUjian>();
  private tl = new Map<string, TindakLanjut>();
  private riwayatTl: RiwayatTindakLanjut[] = [];
  private agenda: Agenda[];
  private anggota: AnggotaRapor[];
  private rapor = new Map<string, RaporKelas>();
  private feedback: FeedbackRapor[] = [];
  private feedbackUtas = new Map<string, FeedbackUtas>();
  private balasanFb: BalasanFeedback[] = [];
  private riwayatFb: RiwayatFeedback[] = [];
  private notifikasi = new Map<string, Notifikasi>();
  private eventKeys = new Set<string>();
  private jadwal = new Map<string, JadwalPelajaran>();
  private riwayatPerpindahan: RiwayatPerpindahanSiswa[] = [];
  private riwayatPenugasan: RiwayatPenugasan[] = [];

  constructor(awal: DataAwal = {}) {
    this.anggota = [...(awal.anggotaRapor ?? [])];
    this.periode = [...(awal.periode ?? [])];
    this.kelas = [...(awal.kelas ?? [])];
    this.guru = [...(awal.guru ?? [])];
    this.mapel = [...(awal.mapel ?? [])];
    this.siswa = [...(awal.siswa ?? [])];
    this.pengampu = [...(awal.pengampu ?? [])];
    this.wali = [...(awal.wali ?? [])];
    this.ujian = [...(awal.ujian ?? [])];
    this.agenda = [...(awal.agenda ?? [])];
    for (const a of awal.ambang ?? []) this.ambang.set(`${a.periodeId}::${a.mapelId}`, a);
    for (const n of awal.nilai ?? []) this.nilai.set(`${n.periodeId}::${kunciNilai(n.siswaId, n.mapelId)}`, n);
    for (const c of awal.catatanUjian ?? []) this.catatan.set(c.id, c);
    for (const t of awal.tindakLanjut ?? []) this.tl.set(t.id, t);
    for (const rt of awal.riwayatTindakLanjut ?? []) this.riwayatTl.push(rt);
    for (const r of awal.raporKelas ?? []) this.rapor.set(`${r.periodeId}::${r.kelasId}`, r);
    for (const fu of awal.feedbackUtas ?? []) this.feedbackUtas.set(fu.id, fu);
    for (const bf of awal.balasanFeedback ?? []) this.balasanFb.push(bf);
    for (const rf of awal.riwayatFeedback ?? []) this.riwayatFb.push(rf);
    for (const nf of awal.notifikasi ?? []) {
      this.notifikasi.set(nf.id, nf);
      this.eventKeys.add(nf.eventKey);
    }
    for (const j of awal.jadwal ?? []) this.jadwal.set(j.id, j);
    for (const rp of awal.riwayatPerpindahan ?? []) this.riwayatPerpindahan.push(rp);
    for (const rpg of awal.riwayatPenugasan ?? []) this.riwayatPenugasan.push(rpg);
  }

  async versiData() {
    return this.versi;
  }
  private tulis() {
    this.versi++;
  }

  async daftarPeriode() {
    return [...this.periode];
  }
  async daftarKelas() {
    return [...this.kelas];
  }
  async daftarGuru() {
    return [...this.guru];
  }
  async daftarMapel() {
    return [...this.mapel].sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama, "id"));
  }
  async daftarSiswa() {
    return [...this.siswa];
  }
  async siswaByNis(nis: string) {
    const k = nis.trim().toLowerCase();
    return this.siswa.find((s) => s.nis.toLowerCase() === k) ?? null;
  }
  async guruByIdentitas(id: string) {
    const k = id.trim().toLowerCase();
    if (!k) return null;
    return this.guru.find((g) => g.nip?.toLowerCase() === k || g.username?.toLowerCase() === k) ?? null;
  }
  async daftarPengampu(periodeId: string) {
    return this.pengampu.filter((p) => p.periodeId === periodeId);
  }
  async daftarWali(periodeId: string) {
    return this.wali.filter((w) => w.periodeId === periodeId);
  }

  async daftarAmbang(periodeId: string) {
    return [...this.ambang.values()].filter((a) => a.periodeId === periodeId);
  }
  async simpanAmbang(a: Ambang) {
    this.ambang.set(`${a.periodeId}::${a.mapelId}`, a);
    this.tulis();
  }

  async daftarNilai(periodeId: string) {
    return [...this.nilai.values()].filter((n) => n.periodeId === periodeId);
  }
  async simpanNilai(periodeId: string, mapelId: string, perubahan: readonly PerubahanNilai[], oleh: { sub: string; nama: string }, pada: string) {
    let berubah = 0;
    for (const p of perubahan) {
      const k = `${periodeId}::${kunciNilai(p.siswaId, mapelId)}`;
      const lama = this.nilai.get(k);
      if (lama && lama.nilaiAkhir === p.nilaiAkhir && lama.status === p.status) continue;
      this.nilai.set(k, { periodeId, siswaId: p.siswaId, mapelId, nilaiAkhir: p.nilaiAkhir, status: p.status, diperbaruiOleh: oleh.nama, diperbaruiPada: pada });
      this.riwayatN.push({
        id: idBaru("rn"),
        periodeId,
        siswaId: p.siswaId,
        mapelId,
        nilaiLama: lama?.nilaiAkhir ?? null,
        nilaiBaru: p.nilaiAkhir,
        statusLama: lama?.status ?? null,
        statusBaru: p.status,
        oleh: oleh.sub,
        olehNama: oleh.nama,
        pada,
      });
      berubah++;
    }
    if (berubah) this.tulis();
    return berubah;
  }
  async riwayatNilai(periodeId: string, mapelId: string, siswaIds: readonly string[]) {
    const set = new Set(siswaIds);
    return this.riwayatN.filter((r) => r.periodeId === periodeId && r.mapelId === mapelId && set.has(r.siswaId)).reverse();
  }

  async daftarUjian(periodeId: string) {
    return this.ujian.filter((u) => u.periodeId === periodeId);
  }
  async daftarCatatanUjian(periodeId: string) {
    const ids = new Set(this.ujian.filter((u) => u.periodeId === periodeId).map((u) => u.id));
    return [...this.catatan.values()].filter((c) => ids.has(c.ujianId));
  }
  async simpanCatatanUjian(c: CatatanUjian) {
    this.catatan.set(c.id, c);
    this.tulis();
  }

  async daftarTindakLanjut(periodeId: string) {
    return [...this.tl.values()].filter((t) => t.periodeId === periodeId);
  }
  async ambilTindakLanjut(id: string) {
    return this.tl.get(id) ?? null;
  }
  async simpanTindakLanjut(t: TindakLanjut, r: RiwayatTindakLanjut) {
    this.tl.set(t.id, t);
    this.riwayatTl.push(r);
    this.tulis();
  }
  async riwayatTindakLanjut(id: string) {
    return this.riwayatTl.filter((r) => r.tindakLanjutId === id);
  }

  async daftarAgenda() {
    return [...this.agenda];
  }
  async simpanAgenda(a: Agenda) {
    const idx = this.agenda.findIndex((x) => x.id === a.id);
    if (idx >= 0) this.agenda[idx] = a;
    else this.agenda.push(a);
    this.tulis();
  }
  async hapusAgenda(id: string) {
    const awal = this.agenda.length;
    this.agenda = this.agenda.filter((x) => x.id !== id);
    if (this.agenda.length !== awal) {
      this.tulis();
      return true;
    }
    return false;
  }

  async daftarRaporKelas(periodeId: string) {
    return [...this.rapor.values()].filter((r) => r.periodeId === periodeId);
  }
  async daftarAnggotaRapor(periodeId: string, siswaId?: string) {
    return this.anggota.filter((row) => row.periodeId === periodeId && (siswaId === undefined || row.siswaId === siswaId));
  }
  async simpanRaporKelas(r: RaporKelas, f: FeedbackRapor, siswaIds: readonly string[] = []) {
    if (r.status === "TERBIT") {
      const lama = new Set(this.anggota.filter((x) => x.periodeId === r.periodeId).map((x) => x.siswaId));
      if (siswaIds.some((id) => lama.has(id))) throw new Error("Rapor siswa sudah tercatat pada periode ini.");
      this.anggota.push(...siswaIds.map((siswaId) => ({ periodeId: r.periodeId, kelasId: r.kelasId, siswaId })));
    }
    this.rapor.set(`${r.periodeId}::${r.kelasId}`, r);
    this.feedback.push(f);
    this.tulis();
  }
  async daftarFeedbackRapor(periodeId: string) {
    return this.feedback.filter((f) => f.periodeId === periodeId);
  }

  async daftarFeedback(periodeId: string) {
    return [...this.feedbackUtas.values()]
      .filter((f) => f.periodeId === periodeId)
      .sort((a, b) => b.diperbaruiPada.localeCompare(a.diperbaruiPada));
  }
  async ambilFeedback(id: string) {
    return this.feedbackUtas.get(id) ?? null;
  }
  async simpanFeedback(utas: FeedbackUtas, balasan: BalasanFeedback, riwayat: RiwayatFeedback) {
    this.feedbackUtas.set(utas.id, utas);
    this.balasanFb.push(balasan);
    this.riwayatFb.push(riwayat);
    this.tulis();
  }
  async tambahBalasanFeedback(utas: FeedbackUtas, balasan: BalasanFeedback | null, riwayat: RiwayatFeedback) {
    this.feedbackUtas.set(utas.id, utas);
    if (balasan) this.balasanFb.push(balasan);
    this.riwayatFb.push(riwayat);
    this.tulis();
  }
  async daftarBalasanFeedback(feedbackId: string) {
    return this.balasanFb.filter((b) => b.feedbackId === feedbackId).sort((a, b) => a.pada.localeCompare(b.pada));
  }
  async riwayatFeedback(feedbackId: string) {
    return this.riwayatFb.filter((r) => r.feedbackId === feedbackId).sort((a, b) => a.pada.localeCompare(b.pada));
  }

  async daftarNotifikasi() {
    return [...this.notifikasi.values()].sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada));
  }
  async tambahNotifikasi(items: readonly Notifikasi[]) {
    let masuk = 0;
    for (const item of items) {
      if (this.eventKeys.has(item.eventKey)) continue;
      this.eventKeys.add(item.eventKey);
      this.notifikasi.set(item.id, item);
      masuk++;
    }
    if (masuk) this.tulis();
    return masuk;
  }
  async tandaiNotifikasiDibaca(ids: readonly string[], pada: string) {
    let berubah = 0;
    for (const id of ids) {
      const n = this.notifikasi.get(id);
      if (!n || n.dibacaPada !== null) continue;
      this.notifikasi.set(id, { ...n, dibacaPada: pada });
      berubah++;
    }
    if (berubah) this.tulis();
    return berubah;
  }

  async daftarJadwal(periodeId?: string) {
    const semua = [...this.jadwal.values()];
    return periodeId ? semua.filter((j) => j.periodeId === periodeId) : semua;
  }
  async simpanJadwal(items: readonly JadwalPelajaran[]) {
    for (const item of items) this.jadwal.set(item.id, item);
    if (items.length) this.tulis();
    return items.length;
  }
  async ubahJadwal(item: JadwalPelajaran) {
    if (!this.jadwal.has(item.id)) return false;
    this.jadwal.set(item.id, item);
    this.tulis();
    return true;
  }
  async hapusJadwal(id: string) {
    const ok = this.jadwal.delete(id);
    if (ok) this.tulis();
    return ok;
  }

  async simpanPeriode(p: Periode) {
    const idx = this.periode.findIndex((x) => x.id === p.id);
    if (p.aktif) {
      this.periode = this.periode.map((x) => ({ ...x, aktif: x.id === p.id }));
    }
    if (idx >= 0) this.periode[idx] = { ...p };
    else this.periode.push({ ...p });
    this.tulis();
  }

  async simpanKelas(k: Omit<Kelas, "id"> & { id?: string }): Promise<Kelas> {
    if (k.id) {
      const idx = this.kelas.findIndex((x) => x.id === k.id);
      if (idx < 0) throw new Error("Kelas tidak ditemukan.");
      const updated: Kelas = { id: k.id, nama: k.nama, tingkat: k.tingkat, program: k.program };
      this.kelas[idx] = updated;
      this.tulis();
      return updated;
    }
    const baru: Kelas = { id: idBaru("kls"), nama: k.nama, tingkat: k.tingkat, program: k.program };
    this.kelas.push(baru);
    this.tulis();
    return baru;
  }

  async ubahStatusSiswa(siswaId: string, status: Siswa["status"]): Promise<Siswa | null> {
    const idx = this.siswa.findIndex((s) => s.id === siswaId);
    if (idx < 0) return null;
    const lama = this.siswa[idx]!;
    if (lama.status === status) return lama;
    const updated: Siswa = { ...lama, status };
    this.siswa[idx] = updated;
    this.tulis();
    return updated;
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
    const idx = this.siswa.findIndex((s) => s.id === input.siswaId);
    if (idx < 0) throw new Error("Siswa tidak ditemukan.");
    const lama = this.siswa[idx]!;
    this.siswa[idx] = { ...lama, kelasId: input.keKelasId };
    const r: RiwayatPerpindahanSiswa = {
      id: idBaru("pnd"),
      periodeId: input.periodeId,
      siswaId: input.siswaId,
      dariKelasId: lama.kelasId,
      keKelasId: input.keKelasId,
      alasan: input.alasan,
      olehSub: input.olehSub,
      olehNama: input.olehNama,
      pada: input.pada,
    };
    this.riwayatPerpindahan.push(r);
    this.tulis();
    return r;
  }

  async daftarRiwayatPerpindahan(kelasId?: string): Promise<RiwayatPerpindahanSiswa[]> {
    const list = kelasId
      ? this.riwayatPerpindahan.filter((r) => r.dariKelasId === kelasId || r.keKelasId === kelasId)
      : this.riwayatPerpindahan;
    return [...list].sort((a, b) => b.pada.localeCompare(a.pada));
  }

  async simpanGuru(g: { id?: string; nip: string | null; username: string | null; nama: string }): Promise<Guru> {
    if (g.id) {
      const idx = this.guru.findIndex((x) => x.id === g.id);
      if (idx < 0) throw new Error("Guru tidak ditemukan.");
      const updated: Guru = { id: g.id, nip: g.nip, username: g.username, nama: g.nama };
      this.guru[idx] = updated;
      this.tulis();
      return updated;
    }
    const baru: Guru = { id: idBaru("gr"), nip: g.nip, username: g.username, nama: g.nama };
    this.guru.push(baru);
    this.tulis();
    return baru;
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
    const idx = this.wali.findIndex((w) => w.periodeId === input.periodeId && w.kelasId === input.kelasId);
    const lama = idx >= 0 ? this.wali[idx]! : null;
    if (input.guruId === null) {
      if (!lama) return null;
      this.wali.splice(idx, 1);
      const r: RiwayatPenugasan = {
        id: idBaru("rpg"),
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
      this.riwayatPenugasan.push(r);
      this.tulis();
      return r;
    }
    const baru: Wali = {
      periodeId: input.periodeId,
      kelasId: input.kelasId,
      guruId: input.guruId,
      ditetapkanOleh: input.olehNama,
      ditetapkanPada: input.pada,
    };
    if (idx >= 0) this.wali[idx] = baru;
    else this.wali.push(baru);
    const r: RiwayatPenugasan = {
      id: idBaru("rpg"),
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
    this.riwayatPenugasan.push(r);
    this.tulis();
    return r;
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
    const idx = this.pengampu.findIndex(
      (p) => p.periodeId === input.periodeId && p.mapelId === input.mapelId && p.kelasId === input.kelasId,
    );
    const lama = idx >= 0 ? this.pengampu[idx]! : null;
    const baru: Pengampu = {
      periodeId: input.periodeId,
      mapelId: input.mapelId,
      kelasId: input.kelasId,
      guruId: input.guruId,
      ditetapkanOleh: input.olehNama,
      ditetapkanPada: input.pada,
    };
    if (idx >= 0) this.pengampu[idx] = baru;
    else this.pengampu.push(baru);
    const r: RiwayatPenugasan = {
      id: idBaru("rpg"),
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
    this.riwayatPenugasan.push(r);
    this.tulis();
    return r;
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
    const idx = this.pengampu.findIndex(
      (p) => p.periodeId === input.periodeId && p.mapelId === input.mapelId && p.kelasId === input.kelasId,
    );
    if (idx < 0) return null;
    const lama = this.pengampu[idx]!;
    this.pengampu.splice(idx, 1);
    const r: RiwayatPenugasan = {
      id: idBaru("rpg"),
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
    this.riwayatPenugasan.push(r);
    this.tulis();
    return r;
  }

  async daftarRiwayatPenugasan(periodeId?: string, kelasId?: string): Promise<RiwayatPenugasan[]> {
    return this.riwayatPenugasan
      .filter((r) => (!periodeId || r.periodeId === periodeId) && (!kelasId || r.kelasId === kelasId))
      .sort((a, b) => b.pada.localeCompare(a.pada));
  }

  private readonly processedSyncEvents = new Set<string>();
  private readonly lastSyncSequenceByNis = new Map<string, number>();

  async sinkronSiswaMassal(items: readonly SinkronSiswaItem[]): Promise<HasilSinkronSiswa> {
    const seen = new Set<string>();
    const alasanDitolak: { nis: string; alasan: string }[] = [];
    let dipetakan = 0;
    let ditambah = 0;
    let diperbarui = 0;
    let duplikat = 0;
    let kelasBaru = 0;
    const periodeAktif = this.periode.find((p) => p.aktif);

    for (const item of items) {
      if (item.eventId && this.processedSyncEvents.has(item.eventId)) {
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
      if (typeof item.sequence === "number" && Number.isFinite(item.sequence) && item.sequence > 0) {
        const lastSeq = this.lastSyncSequenceByNis.get(key) ?? 0;
        if (item.sequence <= lastSeq) {
          duplikat++;
          continue;
        }
      }
      if (seen.has(key)) {
        duplikat++;
        continue;
      }
      seen.add(key);

      let kelas = this.kelas.find((k) => k.nama.toLowerCase() === namaKelas.toLowerCase());
      if (!kelas) {
        const pecah = pecahNamaKelas(namaKelas);
        kelas = { id: idBaru("kls"), nama: namaKelas, tingkat: pecah.tingkat, program: pecah.program };
        this.kelas.push(kelas);
        kelasBaru++;
      }

      const rawStatus = item.status ?? "AKTIF";
      const status: Siswa["status"] =
        rawStatus === "AKTIF" ? "AKTIF" : rawStatus === "PINDAH" ? "PINDAH" : "NONAKTIF";
      const nisn = item.nisn?.trim() || null;

      let idx = this.siswa.findIndex((s) => s.nis.toLowerCase() === key);
      if (idx < 0 && item.previousNis?.trim()) {
        const prevKey = item.previousNis.trim().toLowerCase();
        idx = this.siswa.findIndex((s) => s.nis.toLowerCase() === prevKey);
      }
      dipetakan++;
      if (idx < 0) {
        this.siswa.push({ id: idBaru("sw"), nis, nisn, nama, kelasId: kelas.id, status });
        ditambah++;
      } else {
        const lama = this.siswa[idx]!;
        const nextNisn = nisn ?? lama.nisn;
        if (lama.nis !== nis || lama.nama !== nama || lama.nisn !== nextNisn || lama.kelasId !== kelas.id || lama.status !== status) {
          if (lama.kelasId !== kelas.id && periodeAktif) {
            this.riwayatPerpindahan.push({
              id: idBaru("pndh"),
              periodeId: periodeAktif.id,
              siswaId: lama.id,
              dariKelasId: lama.kelasId,
              keKelasId: kelas.id,
              alasan: "Sinkronisasi master siswa lintas portal",
              olehSub: "system:sync",
              olehNama: "Sinkronisasi Portal",
              pada: new Date().toISOString(),
            });
          }
          this.siswa[idx] = { ...lama, nis, nama, nisn: nextNisn, kelasId: kelas.id, status };
          diperbarui++;
        }
      }
      if (item.eventId) this.processedSyncEvents.add(item.eventId);
      if (typeof item.sequence === "number" && Number.isFinite(item.sequence) && item.sequence > 0) {
        this.lastSyncSequenceByNis.set(key, item.sequence);
      }
    }

    if (ditambah > 0 || diperbarui > 0 || kelasBaru > 0) this.tulis();
    return { dipetakan, ditambah, diperbarui, duplikat, ditolak: alasanDitolak.length, alasanDitolak, kelasBaru };
  }
}
