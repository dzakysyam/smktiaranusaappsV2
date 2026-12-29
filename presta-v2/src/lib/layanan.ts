import {
  bolehLihatKelas,
  kelasLaporan,
  kelasPengajuan,
  kelasTerlihat,
  kelasVerifikasi,
  punyaIzin,
  type Aktor,
  type Izin,
} from "@/domain/akses";
import {
  hitungTerlambat,
  labelTerlambat,
  putuskanPindai,
  statusTampil,
  validasiJadwal,
  LABEL_STATUS,
  STATUS_KEHADIRAN,
  type Jadwal,
  type KodeTolak,
  type Sesi,
  type StatusKehadiran,
  type StatusTampil,
} from "@/domain/presensi";
import {
  hitungPerKelas,
  hitungPerSiswa,
  hitungRentang,
  petaCatatan,
  tingkatKehadiran,
  trenHarian,
  type Hitungan,
  type TitikTren,
} from "@/domain/rekap";
import { bacaIsiQr, buatToken, dekripsiToken, enkripsiToken, hashToken, isiQr } from "@/domain/token-qr";
import {
  formatTanggalPanjang,
  geserTanggal,
  hariDariTanggal,
  isTanggal,
  jamKeMenit,
  jamWib,
  rentangTanggal,
  waktuSekolah,
} from "@/domain/waktu";
import { antreKejadian } from "./notifikasi/antrean";
import type { Finalisasi, Kelas, Pengajuan, Presensi, PrestaStore, Siswa, StatusSiswa } from "./store/types";

export class GalatLayanan extends Error {
  constructor(
    public readonly status: number,
    public readonly kode: string,
    message: string,
  ) {
    super(message);
  }
}

function wajib(aktor: Aktor, izin: Izin) {
  if (!punyaIzin(aktor, izin)) {
    throw new GalatLayanan(403, "AKSES_DITOLAK", "Peran Anda tidak memiliki izin untuk tindakan ini.");
  }
}

function dalamCakupan(daftar: readonly string[] | null, kelasId: string | null): boolean {
  return daftar === null || (kelasId !== null && daftar.includes(kelasId));
}

function wajibAlasan(alasan: unknown, min = 5): string {
  const a = typeof alasan === "string" ? alasan.trim() : "";
  if (a.length < min) throw new GalatLayanan(400, "ALASAN_WAJIB", `Alasan wajib diisi minimal ${min} karakter.`);
  if (a.length > 500) throw new GalatLayanan(400, "ALASAN_PANJANG", "Alasan maksimal 500 karakter.");
  return a;
}

/** ISO dari tanggal + jam WIB. */
export function isoDariWib(tanggal: string, jam: string): string {
  return new Date(`${tanggal}T${jam}:00+07:00`).toISOString();
}

async function jadwalHari(store: PrestaStore, tanggal: string): Promise<{ jadwal: Jadwal | null; libur: { keterangan: string } | null }> {
  const hari = hariDariTanggal(tanggal);
  const [daftar, libur] = await Promise.all([store.daftarJadwal(), store.ambilLibur(tanggal)]);
  return { jadwal: daftar.find((j) => j.hari === hari) ?? null, libur };
}

/** Hari efektif dalam rentang: ada jadwal aktif, bukan libur, dan tidak melewati hari ini. */
export async function hariEfektif(store: PrestaStore, dari: string, sampai: string, hariIni: string): Promise<string[]> {
  const batas = sampai < hariIni ? sampai : hariIni;
  if (dari > batas) return [];
  const [jadwal, libur] = await Promise.all([store.daftarJadwal(), store.daftarLibur(dari, batas)]);
  const aktif = new Set(jadwal.filter((j) => j.aktif).map((j) => j.hari));
  const liburSet = new Set(libur.map((l) => l.tanggal));
  return rentangTanggal(dari, batas).filter((t) => aktif.has(hariDariTanggal(t)) && !liburSet.has(t));
}

// ---------------------------------------------------------------------------
// Pindai QR

export type SiswaRingkas = { id: string; nama: string; nis: string; kelas: string | null };

export type HasilPindai =
  | {
      ok: true;
      jenis: "TERCATAT" | "SUDAH_TERCATAT";
      sesi: Sesi;
      metode: "QR" | "NIS";
      siswa: SiswaRingkas;
      jam: string;
      terlambat: boolean;
      menitTerlambat: number;
      pesan: string;
      catatan: string | null;
    }
  | { ok: false; kode: KodeTolak; metode: "QR" | "NIS"; pesan: string; siswa: SiswaRingkas | null };

export type AktivitasPindaiItem = {
  id: string;
  pada: string;
  jam: string;
  nama: string;
  nis: string | null;
  kelas: string | null;
  sesi: Sesi;
  hasil: string;
  terlambat: boolean;
};

export type AktivitasPindaiHariIni = {
  tanggal: string;
  labelTanggal: string;
  jamServer: string;
  hariEfektif: boolean;
  keterangan: string | null;
  jadwal: { masukMulai: string; batasMasuk: string; pulangMulai: string; pulangSelesai: string } | null;
  totalSiswa: number;
  ringkas: { hadir: number; terlambat: number; pulang: number };
  aktivitas: AktivitasPindaiItem[];
};

const CACHE_IDEMPOTENSI = new WeakMap<PrestaStore, Map<string, { padaMs: number; janji: Promise<HasilPindai> }>>();

function cacheIdempotensiStore(store: PrestaStore) {
  let peta = CACHE_IDEMPOTENSI.get(store);
  if (!peta) {
    peta = new Map();
    CACHE_IDEMPOTENSI.set(store, peta);
  }
  return peta;
}

async function ringkasSiswa(store: PrestaStore, s: Siswa): Promise<SiswaRingkas> {
  const k = s.kelasId ? await store.ambilKelas(s.kelasId) : null;
  return { id: s.id, nama: s.nama, nis: s.nis, kelas: k?.nama ?? null };
}

export async function pindai(
  store: PrestaStore,
  aktor: Aktor,
  input: { isi?: string; nis?: string; sesi: Sesi; idempotencyKey?: string },
  now = new Date(),
): Promise<HasilPindai> {
  wajib(aktor, "pindai");
  if (input.sesi !== "MASUK" && input.sesi !== "PULANG") {
    throw new GalatLayanan(400, "SESI_TIDAK_VALID", "Sesi harus Masuk atau Pulang.");
  }
  const kunciIdempoten = input.idempotencyKey?.trim();
  if (kunciIdempoten) {
    const cache = cacheIdempotensiStore(store);
    const msSekarang = now.getTime();
    for (const [k, v] of cache) {
      if (msSekarang - v.padaMs > 120_000) cache.delete(k);
    }
    const ada = cache.get(kunciIdempoten);
    if (ada) return ada.janji;
    if (cache.size > 400) {
      const pertama = cache.keys().next().value;
      if (pertama) cache.delete(pertama);
    }
    const janji = jalankanPindai(store, aktor, input, now).catch((err) => {
      cache.delete(kunciIdempoten);
      throw err;
    });
    cache.set(kunciIdempoten, { padaMs: msSekarang, janji });
    return janji;
  }
  return jalankanPindai(store, aktor, input, now);
}

async function jalankanPindai(
  store: PrestaStore,
  aktor: Aktor,
  input: { isi?: string; nis?: string; sesi: Sesi },
  now: Date,
): Promise<HasilPindai> {
  const w = waktuSekolah(now);
  const pada = now.toISOString();
  const nisInput = input.nis?.trim();
  const metode: "QR" | "NIS" = nisInput ? "NIS" : "QR";
  const log = (hasil: string, siswaId: string | null, terlambat = false) =>
    store.tambahLogPindai({ pada, tanggal: w.tanggal, sesi: input.sesi, hasil, siswaId, terlambat, oleh: aktor.username });

  let siswa: Siswa | null = null;
  let kartuDicabut = false;

  if (nisInput) {
    siswa = await store.ambilSiswaNis(nisInput);
    if (!siswa) {
      await log("QR_TIDAK_DIKENAL", null);
      return { ok: false, kode: "QR_TIDAK_DIKENAL", metode, pesan: "Kartu siswa tidak dikenali atau sudah nonaktif.", siswa: null };
    }
  } else {
    const token = bacaIsiQr(String(input.isi ?? ""));
    if (!token) {
      await log("FORMAT_QR", null);
      return { ok: false, kode: "FORMAT_QR", metode, pesan: "QR ini bukan kartu presensi PRESTA.", siswa: null };
    }
    const kartu = await store.kartuDenganHash(hashToken(token));
    if (!kartu) {
      await log("QR_TIDAK_DIKENAL", null);
      return { ok: false, kode: "QR_TIDAK_DIKENAL", metode, pesan: "Kartu siswa tidak dikenali atau sudah nonaktif.", siswa: null };
    }
    kartuDicabut = kartu.dicabutPada !== null;
    siswa = await store.ambilSiswa(kartu.siswaId);
    if (!siswa) {
      await log("QR_TIDAK_DIKENAL", null);
      return { ok: false, kode: "QR_TIDAK_DIKENAL", metode, pesan: "Data siswa untuk QR ini tidak ditemukan.", siswa: null };
    }
  }

  const ringkas = await ringkasSiswa(store, siswa);
  const { jadwal, libur } = await jadwalHari(store, w.tanggal);
  const catatan = await store.ambilPresensi(siswa.id, w.tanggal);
  const keputusan = putuskanPindai({
    sesi: input.sesi,
    waktu: w,
    jadwal,
    libur,
    siswaAktif: siswa.status === "AKTIF",
    kartuDicabut,
    catatan,
  });

  if (keputusan.kind === "DITOLAK") {
    await log(keputusan.kode, siswa.id);
    return { ok: false, kode: keputusan.kode, metode, pesan: keputusan.pesan, siswa: ringkas };
  }
  if (keputusan.kind === "SUDAH_TERCATAT") {
    await log("SUDAH_TERCATAT", siswa.id, catatan?.terlambat ?? false);
    return sudahTercatat(input.sesi, metode, ringkas, keputusan.pada, catatan);
  }

  const sumber = metode === "NIS" ? "MANUAL" : "QR";

  if (keputusan.kind === "CATAT_MASUK") {
    const tulis = await store.catatMasuk({
      siswaId: siswa.id,
      tanggal: w.tanggal,
      kelasId: siswa.kelasId,
      terlambat: keputusan.terlambat,
      menitTerlambat: keputusan.menitTerlambat,
      pada,
      sumber,
      oleh: aktor.username,
      catatan: metode === "NIS" ? "Pencatatan cepat via NIS di pemindai" : null,
    });
    if (tulis.hasil === "SUDAH") {
      await log("SUDAH_TERCATAT", siswa.id, tulis.catatan.terlambat);
      return sudahTercatat("MASUK", metode, ringkas, tulis.catatan.jamMasuk ?? pada, tulis.catatan);
    }
    if (keputusan.statusSebelum && keputusan.statusSebelum !== "HADIR") {
      await store.tambahJejak({
        siswaId: siswa.id,
        tanggal: w.tanggal,
        aksi: "PINDAI_MENGGANTI_STATUS",
        statusSebelum: keputusan.statusSebelum,
        statusSesudah: "HADIR",
        alasan: "Siswa dipindai masuk setelah berstatus lain",
        oleh: aktor.username,
        olehNama: aktor.nama,
        pada,
      });
    }
    await log("TERCATAT", siswa.id, keputusan.terlambat);
    await antreKejadian(store, [{ jenis: keputusan.terlambat ? "TERLAMBAT" : "MASUK", siswaId: siswa.id, tanggal: w.tanggal, pada, menitTerlambat: keputusan.menitTerlambat }], undefined, now);
    const bagianCatatan = [
      keputusan.terlambat ? labelTerlambat(keputusan.menitTerlambat) : null,
      keputusan.statusSebelum && keputusan.statusSebelum !== "HADIR" ? `Status ${LABEL_STATUS[keputusan.statusSebelum]} diganti Hadir` : null,
    ].filter(Boolean);
    return {
      ok: true,
      jenis: "TERCATAT",
      sesi: "MASUK",
      metode,
      siswa: ringkas,
      jam: jamWib(pada) ?? w.jam.slice(0, 5),
      terlambat: keputusan.terlambat,
      menitTerlambat: keputusan.menitTerlambat,
      pesan: "Presensi masuk tercatat",
      catatan: bagianCatatan.length ? bagianCatatan.join(" · ") : null,
    };
  }

  const tulis = await store.catatPulang({
    siswaId: siswa.id,
    tanggal: w.tanggal,
    kelasId: siswa.kelasId,
    pada,
    sumber,
    oleh: aktor.username,
    catatan: metode === "NIS" ? "Pencatatan cepat via NIS di pemindai" : null,
  });
  if (tulis.hasil === "SUDAH") {
    await log("SUDAH_TERCATAT", siswa.id);
    return sudahTercatat("PULANG", metode, ringkas, tulis.catatan.jamPulang ?? pada, tulis.catatan);
  }
  await log("TERCATAT", siswa.id);
  await antreKejadian(store, [{ jenis: "PULANG", siswaId: siswa.id, tanggal: w.tanggal, pada }], undefined, now);
  return {
    ok: true,
    jenis: "TERCATAT",
    sesi: "PULANG",
    metode,
    siswa: ringkas,
    jam: jamWib(pada) ?? w.jam.slice(0, 5),
    terlambat: false,
    menitTerlambat: 0,
    pesan: "Presensi pulang tercatat",
    catatan: null,
  };
}

function sudahTercatat(sesi: Sesi, metode: "QR" | "NIS", siswa: SiswaRingkas, pada: string, c: Presensi | null): HasilPindai {
  const jam = jamWib(pada) ?? "--:--";
  return {
    ok: true,
    jenis: "SUDAH_TERCATAT",
    sesi,
    metode,
    siswa,
    jam,
    terlambat: sesi === "MASUK" ? (c?.terlambat ?? false) : false,
    menitTerlambat: sesi === "MASUK" ? (c?.menitTerlambat ?? 0) : 0,
    pesan: sesi === "MASUK" ? "Presensi masuk sudah tercatat" : "Presensi pulang sudah tercatat",
    catatan: `Tercatat pukul ${jam} WIB`,
  };
}

export async function aktivitasPindaiHariIni(store: PrestaStore, aktor: Aktor, now = new Date()): Promise<AktivitasPindaiHariIni> {
  wajib(aktor, "pindai");
  const w = waktuSekolah(now);
  const [{ jadwal, libur }, siswa, kelas, presensi, log] = await Promise.all([
    jadwalHari(store, w.tanggal),
    store.daftarSiswa({ status: "AKTIF" }),
    store.daftarKelas(),
    store.daftarPresensi({ dari: w.tanggal, sampai: w.tanggal }),
    store.daftarLogPindai({ tanggal: w.tanggal, batas: 20 }),
  ]);
  const petaSiswa = new Map(siswa.map((s) => [s.id, s]));
  const idsHilang = log.map((l) => l.siswaId).filter((x): x is string => x !== null && !petaSiswa.has(x));
  if (idsHilang.length) {
    const ekstra = await store.daftarSiswa({ ids: idsHilang });
    for (const s of ekstra) petaSiswa.set(s.id, s);
  }
  const petaKelas = new Map(kelas.map((k) => [k.id, k.nama]));
  const presensiAktif = presensi.filter((p) => petaSiswa.has(p.siswaId));
  const hadir = presensiAktif.filter((p) => p.status === "HADIR").length;
  const terlambat = presensiAktif.filter((p) => p.status === "HADIR" && p.terlambat).length;
  const pulang = presensiAktif.filter((p) => Boolean(p.jamPulang)).length;
  const efektif = Boolean(jadwal?.aktif) && !libur;
  return {
    tanggal: w.tanggal,
    labelTanggal: formatTanggalPanjang(w.tanggal),
    jamServer: w.jam,
    hariEfektif: efektif,
    keterangan: libur ? `Hari ini libur: ${libur.keterangan}.` : !jadwal?.aktif ? "Tidak ada jadwal presensi hari ini." : null,
    jadwal: jadwal?.aktif
      ? {
          masukMulai: jadwal.masukMulai,
          batasMasuk: jadwal.batasMasuk,
          pulangMulai: jadwal.pulangMulai,
          pulangSelesai: jadwal.pulangSelesai,
        }
      : null,
    totalSiswa: siswa.length,
    ringkas: { hadir, terlambat, pulang },
    aktivitas: log.map((l) => {
      const s = l.siswaId ? petaSiswa.get(l.siswaId) : undefined;
      return {
        id: l.id,
        pada: l.pada,
        jam: jamWib(l.pada) ?? "",
        nama: s?.nama ?? (l.hasil === "FORMAT_QR" ? "QR bukan kartu PRESTA" : "Kartu tidak dikenali"),
        nis: s?.nis ?? null,
        kelas: s?.kelasId ? (petaKelas.get(s.kelasId) ?? null) : null,
        sesi: l.sesi,
        hasil: l.hasil,
        terlambat: l.terlambat,
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// Pencatatan manual (kartu hilang, kamera gagal, koneksi putus)

export const JENIS_MANUAL = {
  KARTU_HILANG: "Kartu hilang/rusak",
  KAMERA_GAGAL: "Kamera atau pemindai gagal",
  KONEKSI: "Koneksi terputus saat pindai",
  LAINNYA: "Lainnya",
} as const;
export type JenisManual = keyof typeof JENIS_MANUAL;

export async function catatManual(
  store: PrestaStore,
  aktor: Aktor,
  input: { siswaId: string; sesi: Sesi; jam?: string | null; jenis: JenisManual; alasan: string },
  now = new Date(),
) {
  wajib(aktor, "catat.manual");
  if (!(input.jenis in JENIS_MANUAL)) throw new GalatLayanan(400, "JENIS_TIDAK_VALID", "Jenis pencatatan manual tidak dikenal.");
  const alasan = wajibAlasan(input.alasan);
  const siswa = await store.ambilSiswa(input.siswaId);
  if (!siswa) throw new GalatLayanan(404, "SISWA_TIDAK_ADA", "Siswa tidak ditemukan.");
  if (siswa.status !== "AKTIF") throw new GalatLayanan(409, "SISWA_TIDAK_AKTIF", "Siswa tidak berstatus aktif.");
  const w = waktuSekolah(now);
  const { jadwal, libur } = await jadwalHari(store, w.tanggal);
  if (libur) throw new GalatLayanan(409, "HARI_LIBUR", `Hari ini libur: ${libur.keterangan}.`);
  if (!jadwal?.aktif) throw new GalatLayanan(409, "TIDAK_ADA_JADWAL", "Tidak ada jadwal presensi hari ini.");
  let menit = w.menit;
  if (input.jam) {
    try {
      menit = jamKeMenit(input.jam);
    } catch {
      throw new GalatLayanan(400, "JAM_TIDAK_VALID", "Format jam harus HH:MM.");
    }
    if (menit > w.menit) throw new GalatLayanan(400, "JAM_MASA_DEPAN", "Jam tidak boleh melewati jam sekarang.");
  }
  const jam = `${String(Math.floor(menit / 60)).padStart(2, "0")}:${String(menit % 60).padStart(2, "0")}`;
  const pada = isoDariWib(w.tanggal, jam);
  const keterangan = `${JENIS_MANUAL[input.jenis]}: ${alasan}`;
  const ringkas = await ringkasSiswa(store, siswa);

  if (input.sesi === "MASUK") {
    const t = hitungTerlambat(jadwal, menit);
    const tulis = await store.catatMasuk({
      siswaId: siswa.id, tanggal: w.tanggal, kelasId: siswa.kelasId, ...t, pada, sumber: "MANUAL", oleh: aktor.username, catatan: keterangan,
    });
    if (tulis.hasil === "SUDAH") {
      throw new GalatLayanan(409, "SUDAH_TERCATAT", `Siswa sudah tercatat masuk pukul ${jamWib(tulis.catatan.jamMasuk)}.`);
    }
    await store.tambahJejak({
      siswaId: siswa.id, tanggal: w.tanggal, aksi: "CATAT_MANUAL_MASUK", statusSebelum: null, statusSesudah: "HADIR", alasan: keterangan,
      oleh: aktor.username, olehNama: aktor.nama, pada: now.toISOString(),
    });
    return { siswa: ringkas, sesi: input.sesi, jam, terlambat: t.terlambat, menitTerlambat: t.menitTerlambat };
  }
  const tulis = await store.catatPulang({ siswaId: siswa.id, tanggal: w.tanggal, kelasId: siswa.kelasId, pada, sumber: "MANUAL", oleh: aktor.username, catatan: keterangan });
  if (tulis.hasil === "SUDAH") {
    throw new GalatLayanan(409, "SUDAH_TERCATAT", `Siswa sudah tercatat pulang pukul ${jamWib(tulis.catatan.jamPulang)}.`);
  }
  await store.tambahJejak({
    siswaId: siswa.id, tanggal: w.tanggal, aksi: "CATAT_MANUAL_PULANG", statusSebelum: null, statusSesudah: null, alasan: keterangan,
    oleh: aktor.username, olehNama: aktor.nama, pada: now.toISOString(),
  });
  return { siswa: ringkas, sesi: input.sesi, jam, terlambat: false, menitTerlambat: 0 };
}

// ---------------------------------------------------------------------------
// Koreksi status oleh guru piket / admin (dengan alasan dan jejak)

export async function koreksiStatus(
  store: PrestaStore,
  aktor: Aktor,
  input: { siswaId: string; tanggal: string; status: StatusKehadiran; alasan: string },
  now = new Date(),
) {
  wajib(aktor, "koreksi");
  if (!STATUS_KEHADIRAN.includes(input.status)) throw new GalatLayanan(400, "STATUS_TIDAK_VALID", "Status tidak dikenal.");
  if (!isTanggal(input.tanggal)) throw new GalatLayanan(400, "TANGGAL_TIDAK_VALID", "Tanggal tidak valid.");
  const hariIni = waktuSekolah(now).tanggal;
  if (input.tanggal > hariIni) throw new GalatLayanan(400, "TANGGAL_MASA_DEPAN", "Koreksi hanya untuk hari ini atau sebelumnya.");
  const alasan = wajibAlasan(input.alasan);
  const siswa = await store.ambilSiswa(input.siswaId);
  if (!siswa) throw new GalatLayanan(404, "SISWA_TIDAK_ADA", "Siswa tidak ditemukan.");
  const { sebelum, sesudah } = await store.aturStatus({
    siswaId: siswa.id, tanggal: input.tanggal, kelasId: siswa.kelasId, status: input.status, sumber: "KOREKSI", oleh: aktor.username, catatan: `Koreksi: ${alasan}`,
  });
  await store.tambahJejak({
    siswaId: siswa.id, tanggal: input.tanggal, aksi: "KOREKSI_STATUS", statusSebelum: sebelum?.status ?? "BELUM_PRESENSI", statusSesudah: sesudah.status,
    alasan, oleh: aktor.username, olehNama: aktor.nama, pada: now.toISOString(),
  });
  return { sebelum: sebelum?.status ?? "BELUM_PRESENSI", sesudah: sesudah.status };
}

// ---------------------------------------------------------------------------
// Pengajuan izin / sakit (sekretaris, wali kelas, guru piket) dan verifikasi wali kelas

export async function buatPengajuan(
  store: PrestaStore,
  aktor: Aktor,
  input: { siswaId: string; tanggal: string; jenis: "IZIN" | "SAKIT"; alasan: string },
  now = new Date(),
): Promise<Pengajuan> {
  wajib(aktor, "pengajuan.buat");
  if (input.jenis !== "IZIN" && input.jenis !== "SAKIT") throw new GalatLayanan(400, "JENIS_TIDAK_VALID", "Pengajuan hanya untuk Izin atau Sakit.");
  if (!isTanggal(input.tanggal)) throw new GalatLayanan(400, "TANGGAL_TIDAK_VALID", "Tanggal tidak valid.");
  const hariIni = waktuSekolah(now).tanggal;
  if (input.tanggal < geserTanggal(hariIni, -7) || input.tanggal > geserTanggal(hariIni, 14)) {
    throw new GalatLayanan(400, "TANGGAL_DI_LUAR_BATAS", "Pengajuan hanya untuk 7 hari ke belakang sampai 14 hari ke depan.");
  }
  const alasan = wajibAlasan(input.alasan);
  const siswa = await store.ambilSiswa(input.siswaId);
  if (!siswa) throw new GalatLayanan(404, "SISWA_TIDAK_ADA", "Siswa tidak ditemukan.");
  if (!dalamCakupan(kelasPengajuan(aktor), siswa.kelasId)) {
    throw new GalatLayanan(403, "DI_LUAR_KELAS", "Anda hanya bisa mengajukan untuk siswa di kelas Anda.");
  }
  const { jadwal, libur } = await jadwalHari(store, input.tanggal);
  if (libur || !jadwal?.aktif) throw new GalatLayanan(409, "BUKAN_HARI_EFEKTIF", "Tanggal itu bukan hari sekolah.");
  const menunggu = await store.daftarPengajuan({ siswaId: siswa.id, tanggal: input.tanggal, status: "DIAJUKAN" });
  if (menunggu.length) throw new GalatLayanan(409, "SUDAH_DIAJUKAN", "Sudah ada pengajuan yang menunggu untuk siswa dan tanggal ini.");

  const pada = now.toISOString();
  const p = await store.buatPengajuan({
    siswaId: siswa.id,
    kelasId: siswa.kelasId,
    tanggal: input.tanggal,
    jenis: input.jenis,
    statusDiminta: input.jenis,
    alasan,
    diajukanOleh: aktor.username,
    diajukanOlehNama: aktor.nama,
    diajukanPada: pada,
  });
  await store.tambahJejak({
    siswaId: siswa.id, tanggal: input.tanggal, aksi: `AJUKAN_${input.jenis}`, statusSebelum: null, statusSesudah: input.jenis, alasan,
    oleh: aktor.username, olehNama: aktor.nama, pada,
  });
  // Wali kelas siswa itu (atau admin) yang mengajukan: langsung terverifikasi.
  if (dalamCakupan(kelasVerifikasi(aktor), siswa.kelasId)) {
    return putuskanPengajuan(store, aktor, { id: p.id, keputusan: "SETUJUI", catatan: "Diajukan langsung oleh wali kelas/admin" }, now);
  }
  return p;
}

export async function putuskanPengajuan(
  store: PrestaStore,
  aktor: Aktor,
  input: { id: string; keputusan: "SETUJUI" | "TOLAK"; catatan?: string | null },
  now = new Date(),
): Promise<Pengajuan> {
  wajib(aktor, "pengajuan.verifikasi");
  const p = await store.ambilPengajuan(input.id);
  if (!p) throw new GalatLayanan(404, "PENGAJUAN_TIDAK_ADA", "Pengajuan tidak ditemukan.");
  if (!dalamCakupan(kelasVerifikasi(aktor), p.kelasId)) {
    throw new GalatLayanan(403, "DI_LUAR_KELAS", "Hanya wali kelas siswa ini yang bisa memverifikasi.");
  }
  const catatan = input.catatan?.trim() || null;
  if (input.keputusan === "TOLAK" && (!catatan || catatan.length < 3)) {
    throw new GalatLayanan(400, "CATATAN_WAJIB", "Alasan penolakan wajib diisi minimal 3 karakter.");
  }
  const pada = now.toISOString();
  const hasil = await store.putuskanPengajuan({
    id: p.id,
    status: input.keputusan === "SETUJUI" ? "DIVERIFIKASI" : "DITOLAK",
    oleh: aktor.username,
    olehNama: aktor.nama,
    pada,
    catatan,
  });
  if (!hasil) throw new GalatLayanan(409, "SUDAH_DIPUTUSKAN", "Pengajuan ini sudah diputuskan oleh petugas lain.");
  if (hasil.status === "DIVERIFIKASI") {
    const { sebelum, sesudah } = await store.aturStatus({
      siswaId: p.siswaId, tanggal: p.tanggal, kelasId: p.kelasId, status: p.statusDiminta, sumber: "PENGAJUAN", oleh: aktor.username,
      catatan: `${LABEL_STATUS[p.statusDiminta]}: ${p.alasan}`,
    });
    await store.tambahJejak({
      siswaId: p.siswaId, tanggal: p.tanggal, aksi: "VERIFIKASI_PENGAJUAN", statusSebelum: sebelum?.status ?? "BELUM_PRESENSI",
      statusSesudah: sesudah.status, alasan: catatan, oleh: aktor.username, olehNama: aktor.nama, pada,
    });
  } else {
    await store.tambahJejak({
      siswaId: p.siswaId, tanggal: p.tanggal, aksi: "TOLAK_PENGAJUAN", statusSebelum: null, statusSesudah: null, alasan: catatan,
      oleh: aktor.username, olehNama: aktor.nama, pada,
    });
  }
  return hasil;
}

export async function daftarPengajuan(store: PrestaStore, aktor: Aktor, f: { status?: "DIAJUKAN" | "DIVERIFIKASI" | "DITOLAK" | null; tanggal?: string | null }) {
  const cakupan = punyaIzin(aktor, "pengajuan.verifikasi") ? kelasVerifikasi(aktor) : kelasPengajuan(aktor);
  const terlihat = kelasTerlihat(aktor);
  const kelasIds = cakupan === null ? terlihat : cakupan;
  const daftar = await store.daftarPengajuan({ status: f.status ?? null, tanggal: f.tanggal ?? null, kelasIds, batas: 200 });
  const siswa = await store.daftarSiswa({ ids: [...new Set(daftar.map((p) => p.siswaId))] });
  const kelas = await store.daftarKelas();
  const petaS = new Map(siswa.map((s) => [s.id, s]));
  const petaK = new Map(kelas.map((k) => [k.id, k.nama]));
  const bisaPutus = (p: Pengajuan) => p.status === "DIAJUKAN" && punyaIzin(aktor, "pengajuan.verifikasi") && dalamCakupan(kelasVerifikasi(aktor), p.kelasId);
  return daftar.map((p) => ({
    ...p,
    siswaNama: petaS.get(p.siswaId)?.nama ?? "-",
    siswaNis: petaS.get(p.siswaId)?.nis ?? "-",
    kelasNama: p.kelasId ? (petaK.get(p.kelasId) ?? "-") : "-",
    bisaDiputuskan: bisaPutus(p),
  }));
}

// ---------------------------------------------------------------------------
// Finalisasi guru piket

export async function finalisasiKelas(store: PrestaStore, aktor: Aktor, input: { kelasId: string; tanggal: string }, now = new Date()): Promise<Finalisasi & { dibuat: number }> {
  wajib(aktor, "finalisasi");
  if (!isTanggal(input.tanggal)) throw new GalatLayanan(400, "TANGGAL_TIDAK_VALID", "Tanggal tidak valid.");
  const w = waktuSekolah(now);
  if (input.tanggal > w.tanggal) throw new GalatLayanan(400, "TANGGAL_MASA_DEPAN", "Tidak bisa memfinalisasi hari yang belum berjalan.");
  const kelas = await store.ambilKelas(input.kelasId);
  if (!kelas) throw new GalatLayanan(404, "KELAS_TIDAK_ADA", "Kelas tidak ditemukan.");
  const { jadwal, libur } = await jadwalHari(store, input.tanggal);
  if (libur || !jadwal?.aktif) throw new GalatLayanan(409, "BUKAN_HARI_EFEKTIF", "Tanggal itu bukan hari sekolah.");
  if (input.tanggal === w.tanggal && w.menit <= jamKeMenit(jadwal.batasMasuk)) {
    throw new GalatLayanan(409, "BELUM_LEWAT_BATAS", `Finalisasi hari ini baru bisa setelah batas masuk ${jadwal.batasMasuk} WIB.`);
  }
  const menunggu = await store.daftarPengajuan({ kelasIds: [kelas.id], tanggal: input.tanggal, status: "DIAJUKAN" });
  if (menunggu.length) {
    throw new GalatLayanan(409, "PENGAJUAN_MENUNGGU", `Masih ada ${menunggu.length} pengajuan izin/sakit yang menunggu verifikasi wali kelas.`);
  }
  const siswa = await store.daftarSiswa({ kelasId: kelas.id, status: "AKTIF" });
  const pada = now.toISOString();
  const hasil = await store.finalisasiKelas({ kelasId: kelas.id, tanggal: input.tanggal, siswaIds: siswa.map((s) => s.id), oleh: aktor.username, olehNama: aktor.nama, pada });
  if (!hasil) throw new GalatLayanan(409, "SUDAH_FINAL", "Kelas ini sudah difinalisasi untuk tanggal tersebut.");
  for (const id of hasil.dibuat) {
    await store.tambahJejak({
      siswaId: id, tanggal: input.tanggal, aksi: "FINALISASI", statusSebelum: "BELUM_PRESENSI", statusSesudah: "TANPA_KETERANGAN",
      alasan: "Belum ada catatan saat finalisasi guru piket", oleh: aktor.username, olehNama: aktor.nama, pada,
    });
  }
  // Orang tua hanya diberi tahu untuk hari ini; finalisasi hari yang sudah lewat tidak mengirim pesan.
  if (input.tanggal === w.tanggal && hasil.dibuat.length) {
    await antreKejadian(store, hasil.dibuat.map((id) => ({ jenis: "TANPA_KETERANGAN" as const, siswaId: id, tanggal: input.tanggal })), undefined, now);
  }
  return { ...hasil.finalisasi, dibuat: hasil.dibuat.length };
}

// ---------------------------------------------------------------------------
// Dasbor

export type BarisKelas = {
  kelasId: string;
  nama: string;
  wali: string | null;
  hitungan: Hitungan;
  tingkat: number | null;
  tahap: { tercatat: number; pengajuanMenunggu: number; final: Finalisasi | null };
};

export type Ringkasan = {
  tanggal: string;
  labelTanggal: string;
  hariIni: string;
  jamServer: string;
  hariEfektif: boolean;
  libur: string | null;
  jadwal: Jadwal | null;
  total: Hitungan;
  tingkat: number | null;
  jumlahPetugas: number;
  tahunAktif: string | null;
  kelasTerverifikasi: number;
  perKelas: BarisKelas[];
  tren: TitikTren[];
  pindaiTerbaru: { pada: string; jam: string; nama: string; kelas: string | null; sesi: Sesi; hasil: string; terlambat: boolean }[];
  pengajuanMenunggu: number;
  diperbaruiPada: string;
};

export async function ringkasan(store: PrestaStore, aktor: Aktor, tanggalDiminta: string | null, now = new Date()): Promise<Ringkasan> {
  wajib(aktor, "lihat.ringkasan");
  const w = waktuSekolah(now);
  const tanggal = tanggalDiminta && isTanggal(tanggalDiminta) && tanggalDiminta <= w.tanggal ? tanggalDiminta : w.tanggal;
  const terlihat = kelasTerlihat(aktor);
  const [semuaKelasSemua, petugasDaftar, tahunDaftar] = await Promise.all([
    store.daftarKelas(),
    store.daftarPetugas(),
    store.daftarTahunAjaran(),
  ]);
  const semuaKelas = semuaKelasSemua.filter((k) => k.aktif && (terlihat === null || terlihat.includes(k.id)));
  const jumlahPetugas = petugasDaftar.filter((p) => p.aktif && (p.admin || p.piket)).length;
  const tahunAktif = tahunDaftar.find((t) => t.aktif)?.nama ?? null;
  const kelasIds = new Set(semuaKelas.map((k) => k.id));
  const siswa = (await store.daftarSiswa({ status: "AKTIF" })).filter((s) => s.kelasId && kelasIds.has(s.kelasId));
  const { jadwal, libur } = await jadwalHari(store, tanggal);
  const efektif = !libur && Boolean(jadwal?.aktif);

  const dariTren = geserTanggal(tanggal, -27);
  const hariTren = (await hariEfektif(store, dariTren, tanggal, w.tanggal)).slice(-14);
  const presensi = await store.daftarPresensi({ dari: hariTren[0] ?? tanggal, sampai: tanggal, siswaIds: siswa.map((s) => s.id) });
  const peta = petaCatatan(presensi);
  const hariIniEfektif = efektif ? [tanggal] : [];
  const perKelasH = hitungPerKelas(siswa, hariIniEfektif, peta);
  const total = hitungRentang(siswa, hariIniEfektif, peta);
  const finalisasi = await store.daftarFinalisasi(tanggal, tanggal);
  const petaFinal = new Map(finalisasi.map((f) => [f.kelasId, f]));
  const pengajuan = await store.daftarPengajuan({ status: "DIAJUKAN", tanggal, kelasIds: terlihat });

  const perKelas: BarisKelas[] = semuaKelas.map((k) => {
    const h = perKelasH.get(k.id) ?? { total: siswa.filter((s) => s.kelasId === k.id).length, hadir: 0, terlambat: 0, izin: 0, sakit: 0, tanpaKeterangan: 0, belum: 0 };
    return {
      kelasId: k.id,
      nama: k.nama,
      wali: k.waliUsername,
      hitungan: h,
      tingkat: tingkatKehadiran(h),
      tahap: {
        tercatat: h.total - h.belum,
        pengajuanMenunggu: pengajuan.filter((p) => p.kelasId === k.id).length,
        final: petaFinal.get(k.id) ?? null,
      },
    };
  });

  const log = await store.daftarLogPindai({ tanggal, batas: 12 });
  const petaSiswa = new Map(siswa.map((s) => [s.id, s]));
  const petaKelas = new Map(semuaKelas.map((k) => [k.id, k.nama]));
  const semuaSiswaLog = await store.daftarSiswa({ ids: log.map((l) => l.siswaId).filter((x): x is string => Boolean(x)) });
  for (const s of semuaSiswaLog) if (!petaSiswa.has(s.id)) petaSiswa.set(s.id, s);

  return {
    tanggal,
    labelTanggal: formatTanggalPanjang(tanggal),
    hariIni: w.tanggal,
    jamServer: w.jam,
    hariEfektif: efektif,
    libur: libur?.keterangan ?? null,
    jadwal,
    total,
    tingkat: tingkatKehadiran(total),
    jumlahPetugas,
    tahunAktif,
    kelasTerverifikasi: perKelas.filter((k) => k.tahap.final !== null).length,
    perKelas,
    tren: trenHarian(siswa, hariTren, peta),
    pindaiTerbaru: log
      .filter((l) => terlihat === null || (l.siswaId && kelasIds.has(petaSiswa.get(l.siswaId)?.kelasId ?? "")))
      .map((l) => {
        const s = l.siswaId ? petaSiswa.get(l.siswaId) : undefined;
        return {
          pada: l.pada,
          jam: jamWib(l.pada) ?? "",
          nama: s?.nama ?? "QR tidak dikenal",
          kelas: s?.kelasId ? (petaKelas.get(s.kelasId) ?? null) : null,
          sesi: l.sesi,
          hasil: l.hasil,
          terlambat: l.terlambat,
        };
      }),
    pengajuanMenunggu: pengajuan.length,
    diperbaruiPada: now.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Detail kelas per tanggal

export type BarisSiswaKelas = {
  id: string;
  nis: string;
  nama: string;
  jenisKelamin: "L" | "P" | null;
  status: StatusTampil;
  terlambat: boolean;
  menitTerlambat: number;
  jamMasuk: string | null;
  jamPulang: string | null;
  sumber: string | null;
  catatan: string | null;
  pengajuan: { id: string; jenis: string; status: string } | null;
};

export async function detailKelas(store: PrestaStore, aktor: Aktor, kelasId: string, tanggalDiminta: string | null, now = new Date()) {
  wajib(aktor, "lihat.ringkasan");
  const w = waktuSekolah(now);
  const tanggal = tanggalDiminta && isTanggal(tanggalDiminta) && tanggalDiminta <= w.tanggal ? tanggalDiminta : w.tanggal;
  const kelas = await store.ambilKelas(kelasId);
  if (!kelas) throw new GalatLayanan(404, "KELAS_TIDAK_ADA", "Kelas tidak ditemukan.");
  if (!bolehLihatKelas(aktor, kelas.id)) throw new GalatLayanan(403, "DI_LUAR_KELAS", "Anda tidak punya akses ke kelas ini.");
  const siswa = await store.daftarSiswa({ kelasId: kelas.id, status: "AKTIF" });
  const presensi = await store.daftarPresensi({ dari: tanggal, sampai: tanggal, siswaIds: siswa.map((s) => s.id) });
  const peta = new Map(presensi.map((p) => [p.siswaId, p]));
  const pengajuan = await store.daftarPengajuan({ kelasIds: [kelas.id], tanggal });
  const petaPengajuan = new Map<string, Pengajuan>();
  for (const p of pengajuan) if (!petaPengajuan.has(p.siswaId)) petaPengajuan.set(p.siswaId, p);
  const final = await store.ambilFinalisasi(kelas.id, tanggal);
  const { jadwal, libur } = await jadwalHari(store, tanggal);
  const efektif = !libur && Boolean(jadwal?.aktif);
  const h = hitungRentang(siswa, efektif ? [tanggal] : [], petaCatatan(presensi));

  const baris: BarisSiswaKelas[] = siswa.map((s) => {
    const c = peta.get(s.id) ?? null;
    const p = petaPengajuan.get(s.id);
    return {
      id: s.id,
      nis: s.nis,
      nama: s.nama,
      jenisKelamin: s.jenisKelamin,
      status: statusTampil(c),
      terlambat: c?.terlambat ?? false,
      menitTerlambat: c?.menitTerlambat ?? 0,
      jamMasuk: jamWib(c?.jamMasuk),
      jamPulang: jamWib(c?.jamPulang),
      sumber: c?.sumberMasuk ?? null,
      catatan: c?.catatan ?? null,
      pengajuan: p ? { id: p.id, jenis: p.jenis, status: p.status } : null,
    };
  });
  const urutan: Record<StatusTampil, number> = { BELUM_PRESENSI: 0, TANPA_KETERANGAN: 1, SAKIT: 2, IZIN: 3, HADIR: 4 };
  baris.sort((a, b) => urutan[a.status] - urutan[b.status] || a.nama.localeCompare(b.nama, "id"));

  return {
    kelas: { id: kelas.id, nama: kelas.nama, wali: kelas.waliUsername },
    tanggal,
    labelTanggal: formatTanggalPanjang(tanggal),
    hariIni: w.tanggal,
    hariEfektif: efektif,
    libur: libur?.keterangan ?? null,
    jadwal,
    final,
    hitungan: h,
    tingkat: tingkatKehadiran(h),
    siswa: baris,
    pengajuanMenunggu: pengajuan.filter((p) => p.status === "DIAJUKAN").length,
    izin: {
      ajukan: punyaIzin(aktor, "pengajuan.buat") && dalamCakupan(kelasPengajuan(aktor), kelas.id),
      verifikasi: punyaIzin(aktor, "pengajuan.verifikasi") && dalamCakupan(kelasVerifikasi(aktor), kelas.id),
      finalisasi: punyaIzin(aktor, "finalisasi"),
      koreksi: punyaIzin(aktor, "koreksi"),
      manual: punyaIzin(aktor, "catat.manual"),
      cetakKartu: punyaIzin(aktor, "kartu.cetak") && dalamCakupan(aktor.admin || aktor.kepalaSekolah ? null : aktor.waliKelasIds, kelas.id),
    },
  };
}

// ---------------------------------------------------------------------------
// Riwayat siswa

export async function riwayatSiswa(store: PrestaStore, aktor: Aktor, siswaId: string, rentang: { dari?: string | null; sampai?: string | null }, now = new Date()) {
  const milikSendiri = aktor.siswaSayaId !== null && aktor.siswaSayaId === siswaId;
  if (!milikSendiri) wajib(aktor, "lihat.ringkasan");
  const s = await store.ambilSiswa(siswaId);
  if (!s) throw new GalatLayanan(404, "SISWA_TIDAK_ADA", "Siswa tidak ditemukan.");
  if (!milikSendiri && !dalamCakupan(kelasTerlihat(aktor), s.kelasId)) throw new GalatLayanan(403, "DI_LUAR_KELAS", "Anda tidak punya akses ke siswa ini.");
  const hariIni = waktuSekolah(now).tanggal;
  const sampai = rentang.sampai && isTanggal(rentang.sampai) ? rentang.sampai : hariIni;
  const dari = rentang.dari && isTanggal(rentang.dari) ? rentang.dari : geserTanggal(sampai, -29);
  if (dari > sampai) throw new GalatLayanan(400, "RENTANG_TIDAK_VALID", "Tanggal awal harus sebelum tanggal akhir.");
  if (sampai > geserTanggal(dari, 399)) throw new GalatLayanan(400, "RENTANG_TERLALU_PANJANG", "Rentang riwayat maksimal 400 hari.");
  const efektif = await hariEfektif(store, dari, sampai, hariIni);
  const presensi = await store.daftarPresensi({ dari, sampai, siswaIds: [s.id] });
  const peta = petaCatatan(presensi);
  const h = hitungRentang([s], efektif, peta);
  const kelas = s.kelasId ? await store.ambilKelas(s.kelasId) : null;
  const [kartu] = await store.kartuAktif([s.id]);
  const jejak = await store.daftarJejak({ siswaId: s.id, batas: 50 });
  const petaP = new Map(presensi.map((p) => [p.tanggal, p]));
  return {
    siswa: { id: s.id, nis: s.nis, nama: s.nama, jenisKelamin: s.jenisKelamin, status: s.status },
    kelas: kelas ? { id: kelas.id, nama: kelas.nama } : null,
    kartu: kartu ? { dibuatPada: kartu.dibuatPada } : null,
    dari,
    sampai,
    hitungan: h,
    tingkat: tingkatKehadiran(h),
    harian: [...efektif].reverse().map((t) => {
      const c = petaP.get(t) ?? null;
      return {
        tanggal: t,
        label: formatTanggalPanjang(t),
        status: statusTampil(c),
        terlambat: c?.terlambat ?? false,
        menitTerlambat: c?.menitTerlambat ?? 0,
        jamMasuk: jamWib(c?.jamMasuk),
        jamPulang: jamWib(c?.jamPulang),
        sumber: c?.sumberMasuk ?? null,
        catatan: c?.catatan ?? null,
      };
    }),
    jejak,
    izin: { koreksi: punyaIzin(aktor, "koreksi"), kartu: punyaIzin(aktor, "kartu.kelola") },
  };
}

// ---------------------------------------------------------------------------
// Laporan (harian, mingguan, bulanan, atau rentang bebas)

export type FilterLaporan = { dari: string; sampai: string; kelasId?: string | null; status?: StatusTampil | "TERLAMBAT" | null };

export async function laporan(store: PrestaStore, aktor: Aktor, f: FilterLaporan, now = new Date()) {
  wajib(aktor, "lihat.ringkasan");
  if (!isTanggal(f.dari) || !isTanggal(f.sampai) || f.dari > f.sampai) {
    throw new GalatLayanan(400, "RENTANG_TIDAK_VALID", "Rentang tanggal tidak valid.");
  }
  if (Date.parse(f.sampai) - Date.parse(f.dari) >= 366 * 86_400_000) throw new GalatLayanan(400, "RENTANG_TERLALU_PANJANG", "Rentang laporan maksimal satu tahun.");
  const hariIni = waktuSekolah(now).tanggal;
  const cakupan = kelasLaporan(aktor);
  const terlihat = kelasTerlihat(aktor);
  const boleh = cakupan ?? terlihat;
  const kelas = (await store.daftarKelas()).filter((k) => (boleh === null || boleh.includes(k.id)) && (!f.kelasId || k.id === f.kelasId));
  if (f.kelasId && kelas.length === 0) throw new GalatLayanan(403, "DI_LUAR_KELAS", "Anda tidak punya akses ke laporan kelas ini.");
  const kelasIds = new Set(kelas.map((k) => k.id));
  const siswa = (await store.daftarSiswa({ status: "AKTIF" })).filter((s) => s.kelasId && kelasIds.has(s.kelasId));
  const efektif = await hariEfektif(store, f.dari, f.sampai, hariIni);
  const presensi = efektif.length ? await store.daftarPresensi({ dari: efektif[0]!, sampai: efektif[efektif.length - 1]!, siswaIds: siswa.map((s) => s.id) }) : [];
  const peta = petaCatatan(presensi);
  const total = hitungRentang(siswa, efektif, peta);
  const perKelasH = hitungPerKelas(siswa, efektif, peta);
  const perSiswaH = hitungPerSiswa(siswa, efektif, peta);
  const petaK = new Map(kelas.map((k) => [k.id, k]));

  const rincian: { tanggal: string; siswaId: string; nis: string; nama: string; kelas: string; status: StatusTampil; terlambat: boolean; menitTerlambat: number; jamMasuk: string | null; jamPulang: string | null; catatan: string | null }[] = [];
  if (f.status) {
    for (const t of efektif) {
      for (const s of siswa) {
        const c = peta.get(`${s.id}|${t}`) ?? null;
        const st = statusTampil(c);
        const cocok = f.status === "TERLAMBAT" ? st === "HADIR" && c?.terlambat : st === f.status;
        if (!cocok) continue;
        rincian.push({
          tanggal: t, siswaId: s.id, nis: s.nis, nama: s.nama, kelas: petaK.get(s.kelasId ?? "")?.nama ?? "-", status: st,
          terlambat: c?.terlambat ?? false, menitTerlambat: c?.menitTerlambat ?? 0, jamMasuk: jamWib(c?.jamMasuk), jamPulang: jamWib(c?.jamPulang), catatan: c?.catatan ?? null,
        });
      }
    }
  }

  return {
    dari: f.dari,
    sampai: f.sampai,
    hariEfektif: efektif,
    total,
    tingkat: tingkatKehadiran(total),
    perKelas: kelas.map((k) => {
      const h = perKelasH.get(k.id) ?? hitungRentang([], efektif, peta);
      return { kelasId: k.id, nama: k.nama, hitungan: h, tingkat: tingkatKehadiran(h) };
    }),
    perSiswa: siswa
      .map((s) => {
        const h = perSiswaH.get(s.id)!;
        return { siswaId: s.id, nis: s.nis, nama: s.nama, kelas: petaK.get(s.kelasId ?? "")?.nama ?? "-", hitungan: h, tingkat: tingkatKehadiran(h) };
      })
      .sort((a, b) => a.kelas.localeCompare(b.kelas, "id", { numeric: true }) || a.nama.localeCompare(b.nama, "id")),
    rincian,
    trend: trenHarian(siswa, efektif.slice(-31), peta),
  };
}

function selCsv(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  // Cegah formula injection saat dibuka di Excel.
  const aman = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\r\n]/.test(aman) ? `"${aman.replace(/"/g, '""')}"` : aman;
}

/** CSV memakai titik koma (Excel berbahasa Indonesia) dan BOM UTF-8. */
export function laporanKeCsv(l: Awaited<ReturnType<typeof laporan>>, jenis: "rekap" | "rincian"): string {
  const baris: (string | number | null)[][] = [];
  if (jenis === "rincian") {
    baris.push(["Tanggal", "NIS", "Nama Siswa", "Kelas", "Status", "Terlambat (menit)", "Jam Masuk", "Jam Pulang", "Keterangan"]);
    for (const r of l.rincian) {
      baris.push([r.tanggal, r.nis, r.nama, r.kelas, LABEL_STATUS[r.status], r.terlambat ? r.menitTerlambat : 0, r.jamMasuk, r.jamPulang, r.catatan]);
    }
  } else {
    baris.push(["Laporan Presensi PRESTA SMK Tiara Nusa One"]);
    baris.push([`Periode ${l.dari} s.d. ${l.sampai}`, `${l.hariEfektif.length} hari efektif`]);
    baris.push([]);
    baris.push(["NIS", "Nama Siswa", "Kelas", "Hadir", "Terlambat", "Izin", "Sakit", "Tanpa Keterangan", "Belum Presensi", "Tingkat Kehadiran (%)"]);
    for (const r of l.perSiswa) {
      const h = r.hitungan;
      baris.push([r.nis, r.nama, r.kelas, h.hadir, h.terlambat, h.izin, h.sakit, h.tanpaKeterangan, h.belum, r.tingkat === null ? "" : String(r.tingkat).replace(".", ",")]);
    }
    const t = l.total;
    baris.push(["", "TOTAL", "", t.hadir, t.terlambat, t.izin, t.sakit, t.tanpaKeterangan, t.belum, l.tingkat === null ? "" : String(l.tingkat).replace(".", ",")]);
  }
  return "﻿" + baris.map((r) => r.map(selCsv).join(";")).join("\r\n") + "\r\n";
}

// ---------------------------------------------------------------------------
// Kartu QR

export async function terbitkanKartu(store: PrestaStore, aktor: Aktor, input: { siswaId: string; alasan?: string | null }, now = new Date()) {
  wajib(aktor, "kartu.kelola");
  const s = await store.ambilSiswa(input.siswaId);
  if (!s) throw new GalatLayanan(404, "SISWA_TIDAK_ADA", "Siswa tidak ditemukan.");
  if (s.status !== "AKTIF") throw new GalatLayanan(409, "SISWA_TIDAK_AKTIF", "Kartu hanya untuk siswa aktif.");
  const [lama] = await store.kartuAktif([s.id]);
  const alasanTrim = (input.alasan ?? "").trim();
  const alasan = lama ? (alasanTrim.length >= 3 ? alasanTrim : "Generate ulang kartu QR") : null;
  const token = buatToken();
  const pada = now.toISOString();
  const kartu = await store.terbitkanKartu({ siswaId: s.id, tokenHash: hashToken(token), tokenCipher: enkripsiToken(token), oleh: aktor.username, pada, alasanGanti: alasan });
  await store.tambahJejak({
    siswaId: s.id, tanggal: waktuSekolah(now).tanggal, aksi: lama ? "KARTU_DIGANTI" : "KARTU_DITERBITKAN", statusSebelum: null, statusSesudah: null,
    alasan, oleh: aktor.username, olehNama: aktor.nama, pada,
  });
  return { siswaId: s.id, dibuatPada: kartu.dibuatPada, menggantikan: Boolean(lama) };
}

export async function terbitkanKartuMassal(store: PrestaStore, aktor: Aktor, kelasId: string | null, now = new Date()) {
  wajib(aktor, "kartu.kelola");
  const siswa = await store.daftarSiswa({ kelasId: kelasId ?? undefined, status: "AKTIF" });
  const aktif = new Set((await store.kartuAktif(siswa.map((s) => s.id))).map((k) => k.siswaId));
  const belum = siswa.filter((s) => !aktif.has(s.id));
  const pada = now.toISOString();
  const tgl = waktuSekolah(now).tanggal;
  for (let i = 0; i < belum.length; i += 20) {
    await Promise.all(
      belum.slice(i, i + 20).map(async (s) => {
        const token = buatToken();
        await store.terbitkanKartu({ siswaId: s.id, tokenHash: hashToken(token), tokenCipher: enkripsiToken(token), oleh: aktor.username, pada, alasanGanti: null });
        await store.tambahJejak({ siswaId: s.id, tanggal: tgl, aksi: "KARTU_DITERBITKAN", statusSebelum: null, statusSesudah: null, alasan: null, oleh: aktor.username, olehNama: aktor.nama, pada });
      }),
    );
  }
  return { dibuat: belum.length, sudahAda: aktif.size };
}

export async function cabutKartu(store: PrestaStore, aktor: Aktor, input: { siswaId: string; alasan: string }, now = new Date()) {
  wajib(aktor, "kartu.kelola");
  const alasan = wajibAlasan(input.alasan, 3);
  const n = await store.cabutKartu({ siswaId: input.siswaId, oleh: aktor.username, pada: now.toISOString(), alasan });
  if (!n) throw new GalatLayanan(404, "KARTU_TIDAK_ADA", "Siswa ini tidak punya kartu aktif.");
  await store.tambahJejak({
    siswaId: input.siswaId, tanggal: waktuSekolah(now).tanggal, aksi: "KARTU_DICABUT", statusSebelum: null, statusSesudah: null, alasan,
    oleh: aktor.username, olehNama: aktor.nama, pada: now.toISOString(),
  });
  return { dicabut: n };
}

/** Isi QR untuk dicetak. Admin, Kepala Sekolah, dan wali kelas (untuk kelasnya). */
export async function kartuUntukCetak(store: PrestaStore, aktor: Aktor, f: { kelasId?: string | null; siswaId?: string | null; siswaIds?: readonly string[] | null }) {
  wajib(aktor, "kartu.cetak");
  let siswa: Siswa[];
  if (f.siswaIds?.length) {
    siswa = await store.daftarSiswa({ ids: f.siswaIds });
  } else if (f.siswaId) {
    const s = await store.ambilSiswa(f.siswaId);
    siswa = s ? [s] : [];
  } else {
    siswa = await store.daftarSiswa({ kelasId: f.kelasId ?? undefined, status: "AKTIF" });
  }
  const cakupan = aktor.admin || aktor.kepalaSekolah ? null : aktor.waliKelasIds;
  siswa = siswa.filter((s) => dalamCakupan(cakupan, s.kelasId));
  const kartu = await store.kartuAktif(siswa.map((s) => s.id));
  const petaKartu = new Map(kartu.map((k) => [k.siswaId, k]));
  const kelas = new Map((await store.daftarKelas()).map((k) => [k.id, k.nama]));
  return siswa.map((s) => {
    const k = petaKartu.get(s.id);
    const token = k ? dekripsiToken(k.tokenCipher) : null;
    return {
      siswaId: s.id,
      nama: s.nama,
      nis: s.nis,
      kelas: s.kelasId ? (kelas.get(s.kelasId) ?? null) : null,
      isi: token ? isiQr(token) : null,
      dibuatPada: k?.dibuatPada ?? null,
    };
  });
}

// ---------------------------------------------------------------------------
// Data master dan pengaturan (Admin)

export async function daftarSiswaDenganKartu(store: PrestaStore, aktor: Aktor, f: { kelasId?: string | null; cari?: string | null; status?: StatusSiswa | null }) {
  wajib(aktor, "lihat.ringkasan");
  const terlihat = kelasTerlihat(aktor);
  if (f.kelasId && !dalamCakupan(terlihat, f.kelasId)) throw new GalatLayanan(403, "DI_LUAR_KELAS", "Anda tidak punya akses ke kelas ini.");
  const siswa = (await store.daftarSiswa({ kelasId: f.kelasId ?? undefined, cari: f.cari ?? undefined, status: f.status ?? undefined })).filter((s) =>
    dalamCakupan(terlihat, s.kelasId),
  );
  const kartu = new Map((await store.kartuAktif(siswa.map((s) => s.id))).map((k) => [k.siswaId, k]));
  const kelas = new Map((await store.daftarKelas()).map((k) => [k.id, k.nama]));
  return siswa.map((s) => ({
    ...s,
    kelasNama: s.kelasId ? (kelas.get(s.kelasId) ?? "-") : "-",
    kartuAktif: kartu.has(s.id),
    kartuDibuat: kartu.get(s.id)?.dibuatPada ?? null,
  }));
}

export async function simpanSiswa(
  store: PrestaStore,
  aktor: Aktor,
  input: { id?: string; nis: string; nama: string; jenisKelamin: "L" | "P" | null; kelasId: string | null; status: StatusSiswa },
) {
  wajib(aktor, "siswa.kelola");
  const nis = input.nis.trim();
  const nama = input.nama.trim().replace(/\s+/g, " ");
  if (!/^[0-9A-Za-z.\-/]{3,25}$/.test(nis)) throw new GalatLayanan(400, "NIS_TIDAK_VALID", "NIS 3-25 karakter (angka, huruf, titik, strip).");
  if (nama.length < 2 || nama.length > 120) throw new GalatLayanan(400, "NAMA_TIDAK_VALID", "Nama siswa 2-120 karakter.");
  if (!["AKTIF", "LULUS", "KELUAR"].includes(input.status)) throw new GalatLayanan(400, "STATUS_TIDAK_VALID", "Status siswa tidak valid.");
  if (input.kelasId && !(await store.ambilKelas(input.kelasId))) throw new GalatLayanan(400, "KELAS_TIDAK_ADA", "Kelas tidak ditemukan.");
  try {
    const s = await store.simpanSiswa({ id: input.id, nis, nama, jenisKelamin: input.jenisKelamin, kelasId: input.kelasId, status: input.status });
    let kartuAktif = false;
    if (s.status !== "AKTIF") {
      await store.cabutKartu({ siswaId: s.id, oleh: aktor.username, pada: new Date().toISOString(), alasan: `Status siswa ${s.status}` });
    } else {
      const [lama] = await store.kartuAktif([s.id]);
      if (!lama) {
        await terbitkanKartu(store, aktor, { siswaId: s.id });
      }
      kartuAktif = true;
    }
    return { ...s, kartuAktif };
  } catch (e) {
    if (e instanceof Error && /NIS|Unique|unique/.test(e.message)) throw new GalatLayanan(409, "NIS_DIPAKAI", "NIS sudah dipakai siswa lain.");
    throw e;
  }
}

export async function hapusSiswaMassal(store: PrestaStore, aktor: Aktor, ids: readonly string[]) {
  wajib(aktor, "siswa.kelola");
  const bersih = [...new Set(ids.filter((x) => typeof x === "string" && x.trim().length > 0))];
  if (!bersih.length) throw new GalatLayanan(400, "PILIHAN_KOSONG", "Pilih minimal satu siswa untuk dihapus.");
  const terhapus = await store.hapusSiswa(bersih);
  return { terhapus };
}

export async function simpanJadwal(store: PrestaStore, aktor: Aktor, daftar: Jadwal[]) {
  wajib(aktor, "pengaturan");
  if (!Array.isArray(daftar) || daftar.length === 0 || daftar.length > 7) throw new GalatLayanan(400, "JADWAL_TIDAK_VALID", "Jadwal tidak valid.");
  for (const j of daftar) {
    if (!Number.isInteger(j.hari) || j.hari < 1 || j.hari > 7) throw new GalatLayanan(400, "JADWAL_TIDAK_VALID", "Hari harus 1-7.");
    const g = validasiJadwal(j);
    if (g) throw new GalatLayanan(400, "JADWAL_TIDAK_VALID", g);
  }
  await store.simpanJadwal(daftar.map((j) => ({ hari: j.hari, aktif: Boolean(j.aktif), masukMulai: j.masukMulai, batasMasuk: j.batasMasuk, pulangMulai: j.pulangMulai, pulangSelesai: j.pulangSelesai })));
  return store.daftarJadwal();
}

export async function simpanLibur(store: PrestaStore, aktor: Aktor, input: { tanggal: string; keterangan: string }) {
  wajib(aktor, "pengaturan");
  if (!isTanggal(input.tanggal)) throw new GalatLayanan(400, "TANGGAL_TIDAK_VALID", "Tanggal tidak valid.");
  const k = input.keterangan.trim();
  if (k.length < 3 || k.length > 100) throw new GalatLayanan(400, "KETERANGAN_TIDAK_VALID", "Keterangan 3-100 karakter.");
  await store.simpanLibur({ tanggal: input.tanggal, keterangan: k });
}

export async function simpanPetugas(
  store: PrestaStore,
  aktor: Aktor,
  input: { username: string; nama: string; admin: boolean; piket: boolean; sekretarisKelasId: string | null; aktif: boolean },
) {
  wajib(aktor, "pengaturan");
  const username = input.username.trim().toLowerCase();
  if (!/^[a-z0-9._@-]{3,80}$/.test(username)) throw new GalatLayanan(400, "USERNAME_TIDAK_VALID", "Nama pengguna Humanis tidak valid.");
  const nama = input.nama.trim();
  if (nama.length < 2) throw new GalatLayanan(400, "NAMA_TIDAK_VALID", "Nama petugas wajib diisi.");
  if (input.sekretarisKelasId && !(await store.ambilKelas(input.sekretarisKelasId))) throw new GalatLayanan(400, "KELAS_TIDAK_ADA", "Kelas tidak ditemukan.");
  if (username === aktor.username && aktor.admin && !input.admin && !aktor.peranHumanis.includes("ADMIN_IT")) {
    throw new GalatLayanan(409, "TIDAK_BOLEH", "Anda tidak bisa melepas akses admin Anda sendiri.");
  }
  await store.simpanPetugas({ username, nama, admin: input.admin, piket: input.piket, sekretarisKelasId: input.sekretarisKelasId, aktif: input.aktif });
}

export async function aturWaliKelas(store: PrestaStore, aktor: Aktor, input: { kelasId: string; waliUsername: string | null }) {
  wajib(aktor, "pengaturan");
  const k = await store.ambilKelas(input.kelasId);
  if (!k) throw new GalatLayanan(404, "KELAS_TIDAK_ADA", "Kelas tidak ditemukan.");
  const wali = input.waliUsername?.trim().toLowerCase() || null;
  if (wali && !/^[a-z0-9._@-]{3,80}$/.test(wali)) throw new GalatLayanan(400, "USERNAME_TIDAK_VALID", "Nama pengguna Humanis tidak valid.");
  return store.simpanKelas({ ...k, waliUsername: wali });
}

export async function simpanKelas(store: PrestaStore, aktor: Aktor, input: { id?: string; nama: string; waliUsername: string | null; aktif: boolean }) {
  wajib(aktor, "pengaturan");
  const nama = input.nama.trim().replace(/\s+/g, " ").toUpperCase();
  if (nama.length < 2 || nama.length > 40) throw new GalatLayanan(400, "NAMA_TIDAK_VALID", "Nama kelas 2-40 karakter.");
  try {
    return await store.simpanKelas({ id: input.id, nama, waliUsername: input.waliUsername?.trim().toLowerCase() || null, aktif: input.aktif });
  } catch {
    throw new GalatLayanan(409, "NAMA_DIPAKAI", "Nama kelas sudah dipakai.");
  }
}

export type { Kelas };
