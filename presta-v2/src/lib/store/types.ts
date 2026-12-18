import type { CatatanPresensi, Jadwal, StatusKehadiran, SumberCatatan } from "@/domain/presensi";

export type StatusSiswa = "AKTIF" | "LULUS" | "KELUAR";

export type Kelas = {
  readonly id: string;
  readonly nama: string;
  /** Nama pengguna Humanis wali kelas. */
  readonly waliUsername: string | null;
  readonly aktif: boolean;
};

export type Siswa = {
  readonly id: string;
  readonly nis: string;
  readonly nama: string;
  readonly jenisKelamin: "L" | "P" | null;
  readonly status: StatusSiswa;
  readonly kelasId: string | null;
};

export type KartuQr = {
  readonly id: string;
  readonly siswaId: string;
  readonly tokenHash: string;
  readonly tokenCipher: string;
  readonly dibuatOleh: string;
  readonly dibuatPada: string;
  readonly dicabutPada: string | null;
  readonly alasanCabut: string | null;
};

export type Presensi = CatatanPresensi & {
  readonly id: string;
  readonly kelasId: string | null;
  readonly sumberPulang: SumberCatatan | null;
  readonly dicatatOleh: string;
  readonly diperbaruiPada: string;
};

export type JenisPengajuan = "IZIN" | "SAKIT" | "KOREKSI";
export type StatusPengajuan = "DIAJUKAN" | "DIVERIFIKASI" | "DITOLAK";

export type Pengajuan = {
  readonly id: string;
  readonly siswaId: string;
  readonly kelasId: string | null;
  readonly tanggal: string;
  readonly jenis: JenisPengajuan;
  readonly statusDiminta: StatusKehadiran;
  readonly alasan: string;
  readonly diajukanOleh: string;
  readonly diajukanOlehNama: string;
  readonly diajukanPada: string;
  readonly status: StatusPengajuan;
  readonly diputuskanOleh: string | null;
  readonly diputuskanOlehNama: string | null;
  readonly diputuskanPada: string | null;
  readonly catatanPutusan: string | null;
};

export type Finalisasi = {
  readonly kelasId: string;
  readonly tanggal: string;
  readonly oleh: string;
  readonly olehNama: string;
  readonly pada: string;
  readonly jumlahTanpaKeterangan: number;
};

export type Jejak = {
  readonly id: string;
  readonly siswaId: string;
  readonly tanggal: string;
  readonly aksi: string;
  readonly statusSebelum: string | null;
  readonly statusSesudah: string | null;
  readonly alasan: string | null;
  readonly oleh: string;
  readonly olehNama: string;
  readonly pada: string;
};

export type LogPindai = {
  readonly id: string;
  readonly pada: string;
  readonly tanggal: string;
  readonly sesi: "MASUK" | "PULANG";
  /** TERCATAT, SUDAH_TERCATAT, atau kode tolak. */
  readonly hasil: string;
  readonly siswaId: string | null;
  readonly terlambat: boolean;
  readonly oleh: string;
};

export type Petugas = {
  readonly username: string;
  readonly nama: string;
  readonly admin: boolean;
  readonly piket: boolean;
  readonly sekretarisKelasId: string | null;
  readonly aktif: boolean;
};

export type HariLibur = { readonly tanggal: string; readonly keterangan: string };

export type TahunAjaran = {
  readonly id: string;
  readonly nama: string;
  readonly mulai: string;
  readonly selesai: string;
  readonly aktif: boolean;
};

export type StatusOutbox = "MENUNGGU" | "TERKIRIM" | "GAGAL";

export type OutboxLaporan = {
  readonly id: string;
  readonly periode: string;
  readonly versi: number;
  readonly payload: Record<string, unknown>;
  readonly status: StatusOutbox;
  readonly percobaan: number;
  readonly berikutnya: string;
  readonly galatTerakhir: string | null;
  readonly terkirimPada: string | null;
};

export type KontakOrangTua = {
  readonly id: string;
  readonly siswaId: string;
  readonly nama: string;
  readonly hubungan: "AYAH" | "IBU" | "WALI";
  /** Bentuk internasional tanpa plus, misalnya 6281234567890. */
  readonly noWa: string | null;
  readonly email: string | null;
  readonly kirimWa: boolean;
  readonly kirimEmail: boolean;
  /** ORANG_TUA = diisi sendiri lewat tautan; PETUGAS = diisi wali kelas/admin. */
  readonly sumber: "ORANG_TUA" | "PETUGAS";
  readonly persetujuanPada: string | null;
  readonly dibuatPada: string;
  readonly diperbaruiPada: string;
  readonly diperbaruiOleh: string;
};

export type TautanKontak = {
  readonly id: string;
  readonly siswaId: string;
  readonly kodeHash: string;
  readonly dibuatOleh: string;
  readonly dibuatPada: string;
  readonly kedaluwarsaPada: string;
  readonly dicabutPada: string | null;
  readonly jumlahPakai: number;
};

export type StatusNotifikasi = "MENUNGGU" | "TERKIRIM" | "GAGAL";

export type NotifikasiKeluar = {
  readonly id: string;
  /** Kunci unik anti-duplikat: jenis|siswa|tanggal|kanal|tujuan. */
  readonly kunci: string;
  readonly kanal: "WA" | "EMAIL";
  readonly tujuan: string;
  readonly subjek: string;
  readonly isi: string;
  readonly siswaId: string | null;
  readonly jenis: string;
  readonly status: StatusNotifikasi;
  readonly percobaan: number;
  readonly berikutnya: string;
  readonly galatTerakhir: string | null;
  readonly dibuatPada: string;
  readonly terkirimPada: string | null;
};

export type HasilTulis = { readonly hasil: "BARU" | "DIPERBARUI" | "SUDAH"; readonly catatan: Presensi };

export type InputMasuk = {
  readonly siswaId: string;
  readonly tanggal: string;
  readonly kelasId: string | null;
  readonly terlambat: boolean;
  readonly menitTerlambat: number;
  readonly pada: string;
  readonly sumber: SumberCatatan;
  readonly oleh: string;
  readonly catatan: string | null;
};

export type InputPulang = Omit<InputMasuk, "terlambat" | "menitTerlambat">;

export type InputStatus = {
  readonly siswaId: string;
  readonly tanggal: string;
  readonly kelasId: string | null;
  readonly status: StatusKehadiran;
  readonly sumber: SumberCatatan;
  readonly oleh: string;
  readonly catatan: string | null;
};

export type FilterSiswa = {
  readonly kelasId?: string | null;
  readonly status?: StatusSiswa | null;
  readonly cari?: string | null;
  readonly ids?: readonly string[];
};

export type FilterPresensi = {
  readonly dari: string;
  readonly sampai: string;
  readonly siswaIds?: readonly string[];
};

export type FilterPengajuan = {
  readonly status?: StatusPengajuan | null;
  readonly kelasIds?: readonly string[] | null;
  readonly tanggal?: string | null;
  readonly siswaId?: string | null;
  readonly batas?: number;
};

/**
 * Penyimpanan PRESTA. Implementasi Prisma dipakai di server; implementasi memori dipakai uji.
 * Operasi tulis presensi wajib aman terhadap pindai bersamaan: satu siswa, satu tanggal, satu catatan.
 */
export interface PrestaStore {
  daftarKelas(): Promise<Kelas[]>;
  ambilKelas(id: string): Promise<Kelas | null>;
  simpanKelas(k: Omit<Kelas, "id"> & { id?: string }): Promise<Kelas>;

  daftarSiswa(f?: FilterSiswa): Promise<Siswa[]>;
  ambilSiswa(id: string): Promise<Siswa | null>;
  ambilSiswaNis(nis: string): Promise<Siswa | null>;
  simpanSiswa(s: Omit<Siswa, "id"> & { id?: string }): Promise<Siswa>;
  hapusSiswa(ids: readonly string[]): Promise<number>;

  kartuDenganHash(hash: string): Promise<KartuQr | null>;
  kartuAktif(siswaIds: readonly string[]): Promise<KartuQr[]>;
  /** Mencabut kartu aktif siswa (bila ada) lalu menerbitkan kartu baru, dalam satu transaksi. */
  terbitkanKartu(input: { siswaId: string; tokenHash: string; tokenCipher: string; oleh: string; pada: string; alasanGanti: string | null }): Promise<KartuQr>;
  cabutKartu(input: { siswaId: string; oleh: string; pada: string; alasan: string }): Promise<number>;

  daftarJadwal(): Promise<Jadwal[]>;
  simpanJadwal(j: readonly Jadwal[]): Promise<void>;
  ambilLibur(tanggal: string): Promise<HariLibur | null>;
  daftarLibur(dari: string, sampai: string): Promise<HariLibur[]>;
  simpanLibur(l: HariLibur): Promise<void>;
  hapusLibur(tanggal: string): Promise<void>;
  daftarTahunAjaran(): Promise<TahunAjaran[]>;
  simpanTahunAjaran(t: Omit<TahunAjaran, "id"> & { id?: string }): Promise<TahunAjaran>;

  ambilPresensi(siswaId: string, tanggal: string): Promise<Presensi | null>;
  daftarPresensi(f: FilterPresensi): Promise<Presensi[]>;
  catatMasuk(i: InputMasuk): Promise<HasilTulis>;
  catatPulang(i: InputPulang): Promise<HasilTulis>;
  aturStatus(i: InputStatus): Promise<{ sebelum: Presensi | null; sesudah: Presensi }>;

  ambilFinalisasi(kelasId: string, tanggal: string): Promise<Finalisasi | null>;
  daftarFinalisasi(dari: string, sampai: string): Promise<Finalisasi[]>;
  /** Membuat catatan Tanpa Keterangan untuk siswa yang belum punya catatan, lalu mengunci kelas. */
  finalisasiKelas(input: { kelasId: string; tanggal: string; siswaIds: readonly string[]; oleh: string; olehNama: string; pada: string }): Promise<{ finalisasi: Finalisasi; dibuat: string[] } | null>;

  buatPengajuan(p: Omit<Pengajuan, "id" | "status" | "diputuskanOleh" | "diputuskanOlehNama" | "diputuskanPada" | "catatanPutusan">): Promise<Pengajuan>;
  ambilPengajuan(id: string): Promise<Pengajuan | null>;
  daftarPengajuan(f?: FilterPengajuan): Promise<Pengajuan[]>;
  /** Hanya berhasil bila status saat ini masih DIAJUKAN (aman terhadap dua penyetuju bersamaan). */
  putuskanPengajuan(input: { id: string; status: "DIVERIFIKASI" | "DITOLAK"; oleh: string; olehNama: string; pada: string; catatan: string | null }): Promise<Pengajuan | null>;

  tambahJejak(j: Omit<Jejak, "id">): Promise<void>;
  daftarJejak(f: { siswaId?: string; tanggal?: string; batas?: number }): Promise<Jejak[]>;

  tambahLogPindai(l: Omit<LogPindai, "id">): Promise<void>;
  daftarLogPindai(f: { tanggal: string; batas: number }): Promise<LogPindai[]>;

  ambilPetugas(username: string): Promise<Petugas | null>;
  daftarPetugas(): Promise<Petugas[]>;
  simpanPetugas(p: Petugas): Promise<void>;

  ambilOutbox(periode: string): Promise<OutboxLaporan | null>;
  simpanOutbox(o: Omit<OutboxLaporan, "id"> & { id?: string }): Promise<OutboxLaporan>;
  daftarOutboxSiap(pada: string, batas: number): Promise<OutboxLaporan[]>;

  daftarKontak(siswaIds: readonly string[]): Promise<KontakOrangTua[]>;
  ambilKontak(id: string): Promise<KontakOrangTua | null>;
  simpanKontak(k: Omit<KontakOrangTua, "id"> & { id?: string }): Promise<KontakOrangTua>;
  hapusKontak(id: string): Promise<void>;

  simpanTautan(t: Omit<TautanKontak, "id"> & { id?: string }): Promise<TautanKontak>;
  tautanDenganHash(kodeHash: string): Promise<TautanKontak | null>;
  /** Menambah jumlah pakai hanya bila tautan masih berlaku dan di bawah batas; false bila gagal. */
  pakaiTautan(id: string, pada: string, maksPakai: number): Promise<boolean>;
  cabutTautanSiswa(siswaId: string, pada: string): Promise<number>;
  daftarTautanAktif(siswaId: string, pada: string): Promise<TautanKontak[]>;

  /** Menyimpan pesan ke antrean. Mengembalikan false bila kunci yang sama sudah ada (tidak dikirim dua kali). */
  antreNotifikasi(n: Omit<NotifikasiKeluar, "id">): Promise<boolean>;
  daftarNotifikasiSiap(pada: string, batas: number): Promise<NotifikasiKeluar[]>;
  perbaruiNotifikasi(id: string, ubah: Partial<Pick<NotifikasiKeluar, "status" | "percobaan" | "berikutnya" | "galatTerakhir" | "terkirimPada">>): Promise<void>;
  daftarNotifikasiTerbaru(batas: number): Promise<NotifikasiKeluar[]>;
  hitungNotifikasi(sejak: string): Promise<Record<StatusNotifikasi, number>>;

  ambilPengaturan<T>(kunci: string): Promise<T | null>;
  simpanPengaturan(kunci: string, nilai: unknown): Promise<void>;
}
