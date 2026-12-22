import type { BalasanFeedback, FeedbackUtas, RiwayatFeedback } from "@/domain/feedback";
import type { Agenda } from "@/domain/kalender";
import { kunciNilai, type Ambang, type Nilai } from "@/domain/nilai";
import type { Notifikasi } from "@/domain/notifikasi";
import type { FeedbackRapor, RaporKelas } from "@/domain/rapor";
import type { RiwayatTindakLanjut, TindakLanjut } from "@/domain/tindak-lanjut";
import type { CatatanUjian, Ujian } from "@/domain/ujian";
import type { ErapStore, Guru, JadwalPelajaran, Kelas, Mapel, Pengampu, Periode, PerubahanNilai, RiwayatNilai, Siswa, Wali } from "./types";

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
  raporKelas?: RaporKelas[];
  feedbackUtas?: FeedbackUtas[];
  balasanFeedback?: BalasanFeedback[];
  riwayatFeedback?: RiwayatFeedback[];
  notifikasi?: Notifikasi[];
  jadwal?: JadwalPelajaran[];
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
  private rapor = new Map<string, RaporKelas>();
  private feedback: FeedbackRapor[] = [];
  private feedbackUtas = new Map<string, FeedbackUtas>();
  private balasanFb: BalasanFeedback[] = [];
  private riwayatFb: RiwayatFeedback[] = [];
  private notifikasi = new Map<string, Notifikasi>();
  private eventKeys = new Set<string>();
  private jadwal = new Map<string, JadwalPelajaran>();

  constructor(awal: DataAwal = {}) {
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

  async daftarRaporKelas(periodeId: string) {
    return [...this.rapor.values()].filter((r) => r.periodeId === periodeId);
  }
  async simpanRaporKelas(r: RaporKelas, f: FeedbackRapor) {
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
  async hapusJadwal(id: string) {
    const ok = this.jadwal.delete(id);
    if (ok) this.tulis();
    return ok;
  }
}
