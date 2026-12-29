import type { Aktor } from "@/domain/akses";
import type { BalasanFeedback, FeedbackUtas, RiwayatFeedback } from "@/domain/feedback";
import type { Agenda } from "@/domain/kalender";
import type { Ambang, Nilai, StatusNilai } from "@/domain/nilai";
import type { Notifikasi } from "@/domain/notifikasi";
import type { FeedbackRapor, RaporKelas } from "@/domain/rapor";
import type { RiwayatTindakLanjut, TindakLanjut } from "@/domain/tindak-lanjut";
import type { CatatanUjian, Ujian } from "@/domain/ujian";

export type AnggotaRapor = {
  readonly periodeId: string;
  readonly siswaId: string;
  readonly kelasId: string;
};

export type Periode = {
  readonly id: string;
  readonly tahunAjaran: string;
  readonly semester: "GANJIL" | "GENAP";
  readonly aktif: boolean;
  readonly mulai: string;
  readonly selesai: string;
};

export type Kelas = { readonly id: string; readonly nama: string; readonly tingkat: string; readonly program: string };
export type Guru = { readonly id: string; readonly nip: string | null; readonly username: string | null; readonly nama: string };
export type Mapel = {
  readonly id: string;
  readonly kode: string | null;
  readonly nama: string;
  readonly kelompok: string;
  readonly wajib: boolean;
  /** false = hasil impor otomatis, sekolah belum mengonfirmasi status wajib/pilihan. */
  readonly wajibTerkonfirmasi: boolean;
  readonly urutan: number;
};
export type Pengampu = {
  readonly periodeId: string;
  readonly mapelId: string;
  readonly kelasId: string;
  readonly guruId: string;
  readonly ditetapkanOleh?: string | null;
  readonly ditetapkanPada?: string | null;
};
export type Wali = {
  readonly periodeId: string;
  readonly kelasId: string;
  readonly guruId: string;
  readonly ditetapkanOleh?: string | null;
  readonly ditetapkanPada?: string | null;
};
export type RiwayatPerpindahanSiswa = {
  readonly id: string;
  readonly periodeId: string;
  readonly siswaId: string;
  readonly dariKelasId: string;
  readonly keKelasId: string;
  readonly alasan: string;
  readonly olehSub: string;
  readonly olehNama: string;
  readonly pada: string;
};
export type RiwayatPenugasan = {
  readonly id: string;
  readonly periodeId: string;
  readonly jenis: "WALI_KELAS" | "PENGAMPU";
  readonly aksi: "TETAPKAN" | "GANTI" | "HAPUS";
  readonly kelasId: string;
  readonly mapelId: string | null;
  readonly guruLamaId: string | null;
  readonly guruBaruId: string | null;
  readonly catatan: string | null;
  readonly olehSub: string;
  readonly olehNama: string;
  readonly pada: string;
};
export type SinkronSiswaItem = {
  readonly eventId?: string;
  readonly sequence?: number;
  readonly previousNis?: string | null;
  readonly nis: string;
  readonly nisn?: string | null;
  readonly nama: string;
  readonly namaKelas: string;
  readonly status?: "AKTIF" | "PINDAH" | "NONAKTIF" | "LULUS" | "KELUAR";
};
export type HasilSinkronSiswa = {
  readonly dipetakan: number;
  readonly ditambah: number;
  readonly diperbarui: number;
  readonly duplikat: number;
  readonly ditolak: number;
  readonly alasanDitolak: readonly { nis: string; alasan: string }[];
  readonly kelasBaru: number;
};
export type Siswa = {
  readonly id: string;
  readonly nis: string;
  readonly nisn: string | null;
  readonly nama: string;
  readonly kelasId: string;
  readonly status: "AKTIF" | "PINDAH" | "NONAKTIF";
};

export type RiwayatNilai = {
  readonly id: string;
  readonly periodeId: string;
  readonly siswaId: string;
  readonly mapelId: string;
  readonly nilaiLama: number | null;
  readonly nilaiBaru: number | null;
  readonly statusLama: StatusNilai | null;
  readonly statusBaru: StatusNilai;
  readonly oleh: string;
  readonly olehNama: string;
  readonly pada: string;
};

export type PerubahanNilai = { readonly siswaId: string; readonly nilaiAkhir: number | null; readonly status: StatusNilai };

export type JadwalPelajaran = {
  readonly id: string;
  readonly periodeId: string;
  readonly kelasNama: string;
  readonly hari: string;
  readonly jamMulai: string;
  readonly jamSelesai: string;
  readonly mapelNama: string;
  readonly guruNama: string;
  readonly ruang: string | null;
  readonly diunggahOleh: string;
  readonly dibuatPada: string;
};

export interface ErapStore {
  readonly jenis: "memory" | "prisma";
  /** Naik setiap ada penulisan. Dipakai klien real-time untuk tahu ada perubahan. */
  versiData(): Promise<number>;

  daftarPeriode(): Promise<Periode[]>;
  daftarKelas(): Promise<Kelas[]>;
  daftarGuru(): Promise<Guru[]>;
  daftarMapel(): Promise<Mapel[]>;
  daftarSiswa(): Promise<Siswa[]>;
  siswaByNis(nis: string): Promise<Siswa | null>;
  guruByIdentitas(nipAtauUsername: string): Promise<Guru | null>;
  daftarPengampu(periodeId: string): Promise<Pengampu[]>;
  daftarWali(periodeId: string): Promise<Wali[]>;

  daftarAmbang(periodeId: string): Promise<Ambang[]>;
  simpanAmbang(a: Ambang, oleh: string): Promise<void>;

  daftarNilai(periodeId: string): Promise<Nilai[]>;
  simpanNilai(periodeId: string, mapelId: string, perubahan: readonly PerubahanNilai[], oleh: { sub: string; nama: string }, pada: string): Promise<number>;
  riwayatNilai(periodeId: string, mapelId: string, siswaIds: readonly string[]): Promise<RiwayatNilai[]>;

  daftarUjian(periodeId: string): Promise<Ujian[]>;
  daftarCatatanUjian(periodeId: string): Promise<CatatanUjian[]>;
  simpanCatatanUjian(c: CatatanUjian): Promise<void>;

  daftarTindakLanjut(periodeId: string): Promise<TindakLanjut[]>;
  ambilTindakLanjut(id: string): Promise<TindakLanjut | null>;
  simpanTindakLanjut(tl: TindakLanjut, riwayat: RiwayatTindakLanjut): Promise<void>;
  riwayatTindakLanjut(id: string): Promise<RiwayatTindakLanjut[]>;

  daftarAgenda(): Promise<Agenda[]>;
  simpanAgenda(a: Agenda): Promise<void>;
  hapusAgenda(id: string): Promise<boolean>;

  daftarRaporKelas(periodeId: string): Promise<RaporKelas[]>;
  daftarAnggotaRapor(periodeId: string, siswaId?: string): Promise<AnggotaRapor[]>;
  simpanRaporKelas(r: RaporKelas, feedback: FeedbackRapor, siswaIds?: readonly string[]): Promise<void>;
  daftarFeedbackRapor(periodeId: string): Promise<FeedbackRapor[]>;

  daftarFeedback(periodeId: string): Promise<FeedbackUtas[]>;
  ambilFeedback(id: string): Promise<FeedbackUtas | null>;
  simpanFeedback(utas: FeedbackUtas, balasan: BalasanFeedback, riwayat: RiwayatFeedback): Promise<void>;
  tambahBalasanFeedback(utas: FeedbackUtas, balasan: BalasanFeedback | null, riwayat: RiwayatFeedback): Promise<void>;
  daftarBalasanFeedback(feedbackId: string): Promise<BalasanFeedback[]>;
  riwayatFeedback(feedbackId: string): Promise<RiwayatFeedback[]>;

  daftarNotifikasi(aktor?: Aktor): Promise<Notifikasi[]>;
  tambahNotifikasi(items: readonly Notifikasi[]): Promise<number>;
  tandaiNotifikasiDibaca(ids: readonly string[], pada: string): Promise<number>;

  daftarJadwal(periodeId?: string): Promise<JadwalPelajaran[]>;
  simpanJadwal(items: readonly JadwalPelajaran[]): Promise<number>;
  ubahJadwal(item: JadwalPelajaran): Promise<boolean>;
  hapusJadwal(id: string): Promise<boolean>;

  simpanPeriode(p: Periode): Promise<void>;
  simpanKelas(k: Omit<Kelas, "id"> & { id?: string }): Promise<Kelas>;
  ubahStatusSiswa(siswaId: string, status: Siswa["status"]): Promise<Siswa | null>;
  pindahSiswaKelas(input: {
    periodeId: string;
    siswaId: string;
    keKelasId: string;
    alasan: string;
    olehSub: string;
    olehNama: string;
    pada: string;
  }): Promise<RiwayatPerpindahanSiswa>;
  daftarRiwayatPerpindahan(kelasId?: string): Promise<RiwayatPerpindahanSiswa[]>;
  simpanGuru(g: { id?: string; nip: string | null; username: string | null; nama: string }): Promise<Guru>;
  simpanWali(input: {
    periodeId: string;
    kelasId: string;
    guruId: string | null;
    catatan?: string | null;
    olehSub: string;
    olehNama: string;
    pada: string;
  }): Promise<RiwayatPenugasan | null>;
  simpanPengampu(input: {
    periodeId: string;
    mapelId: string;
    kelasId: string;
    guruId: string;
    catatan?: string | null;
    olehSub: string;
    olehNama: string;
    pada: string;
  }): Promise<RiwayatPenugasan>;
  hapusPengampu(input: {
    periodeId: string;
    mapelId: string;
    kelasId: string;
    catatan?: string | null;
    olehSub: string;
    olehNama: string;
    pada: string;
  }): Promise<RiwayatPenugasan | null>;
  daftarRiwayatPenugasan(periodeId?: string, kelasId?: string): Promise<RiwayatPenugasan[]>;
  sinkronSiswaMassal(items: readonly SinkronSiswaItem[]): Promise<HasilSinkronSiswa>;
}
