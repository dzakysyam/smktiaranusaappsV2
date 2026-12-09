import { bacaDump, type SqlRow, type SqlValue } from "./mysql-dump";

export type ImporTahunAjaran = {
  legacyId: number;
  nama: string;
  mulai: string;
  selesai: string;
  aktif: boolean;
};

export type ImporKelas = {
  legacyId: number;
  nama: string;
  waliUsername: string | null;
};

export type ImporSiswa = {
  legacyId: number;
  nis: string;
  nama: string;
  jenisKelamin: "L" | "P" | null;
  status: "AKTIF" | "LULUS" | "KELUAR";
  kelasLegacyId: number | null;
};

export type ImporPetugas = {
  username: string;
  nama: string;
  admin: boolean;
  piket: boolean;
  sekretarisKelasLegacyId: number | null;
};

export type ImporPresensi = {
  siswaLegacyId: number;
  tanggal: string;
  status: "HADIR" | "IZIN" | "SAKIT" | "TANPA_KETERANGAN";
  terlambat: boolean;
  jamDatang: string | null;
  keterangan: string | null;
};

export type ImporFinalisasi = {
  kelasLegacyId: number;
  tanggal: string;
  pada: string | null;
};

export type ImporLibur = {
  tanggal: string;
  keterangan: string;
};

export type ImporAkunPerluHumanis = {
  username: string;
  nama: string;
  peranLama: string;
};

export type RencanaImpor = {
  tahunAjaran: ImporTahunAjaran[];
  kelas: ImporKelas[];
  siswa: ImporSiswa[];
  petugas: ImporPetugas[];
  presensi: ImporPresensi[];
  finalisasi: ImporFinalisasi[];
  libur: ImporLibur[];
  jadwal: SqlRow[];
  akunPerluHumanis: ImporAkunPerluHumanis[];
  peringatan: string[];
};

function asStr(v: SqlValue | undefined): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s.length > 0 ? s : null;
}

function asNum(v: SqlValue | undefined): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && /^-?\d+$/.test(v.trim())) return Number(v.trim());
  return null;
}

function asBool(v: SqlValue | undefined): boolean {
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") return /^(1|true|aktif|ya)$/i.test(v.trim());
  return false;
}

function mapStatusSiswa(raw: string | null): "AKTIF" | "LULUS" | "KELUAR" {
  const s = (raw ?? "aktif").toLowerCase();
  if (s === "aktif") return "AKTIF";
  if (s === "lulus") return "LULUS";
  return "KELUAR";
}

function mapJenisKelamin(raw: string | null): "L" | "P" | null {
  const s = (raw ?? "").toUpperCase();
  if (s === "L" || s === "LAKI-LAKI") return "L";
  if (s === "P" || s === "PEREMPUAN") return "P";
  return null;
}

function formatJam(raw: string | null): string | null {
  if (!raw) return null;
  const m = /^(\d{2}:\d{2})/.exec(raw.trim());
  return m ? m[1]! : null;
}

function mapStatusPresensi(
  raw: string | null,
): { status: "HADIR" | "IZIN" | "SAKIT" | "TANPA_KETERANGAN"; terlambat: boolean } | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (!s || s.includes("belum ada keterangan")) return null;
  if (s === "terlambat") return { status: "HADIR", terlambat: true };
  if (s === "hadir") return { status: "HADIR", terlambat: false };
  if (s === "izin") return { status: "IZIN", terlambat: false };
  if (s === "sakit") return { status: "SAKIT", terlambat: false };
  if (s === "alfa" || s === "alpha" || s === "tanpa keterangan" || s === "tk") {
    return { status: "TANPA_KETERANGAN", terlambat: false };
  }
  return null;
}

/**
 * Menyusun rencana impor idempoten dari dump MySQL PRESTA lama ke skema PRESTA v2.
 * Hash kata sandi lama tidak pernah disalin.
 */
export function rencanakanImpor(sql: string): RencanaImpor {
  const tabel = bacaDump(sql, [
    "tahun_ajaran",
    "kelas",
    "users",
    "siswa",
    "absensi",
    "verifikasi_kelas",
    "kalender_akademik",
    "pengaturan_jam_presensi",
  ]);
  const peringatan: string[] = [];

  const usersRows = tabel.get("users") ?? [];
  const usernameById = new Map<number, string>();
  const akunPerluHumanis: ImporAkunPerluHumanis[] = [];

  for (const row of usersRows) {
    const id = asNum(row.id);
    const rawUser = asStr(row.username);
    if (!rawUser) continue;
    const username = rawUser.toLowerCase();
    if (id !== null) usernameById.set(id, username);
    akunPerluHumanis.push({
      username,
      nama: asStr(row.nama_lengkap) ?? asStr(row.nama) ?? username,
      peranLama: asStr(row.role) ?? "guru",
    });
  }

  const tahunAjaran: ImporTahunAjaran[] = [];
  for (const row of tabel.get("tahun_ajaran") ?? []) {
    const legacyId = asNum(row.id);
    const nama = asStr(row.nama) ?? asStr(row.tahun_ajaran) ?? asStr(row.nama_tahun);
    if (legacyId === null || !nama) continue;
    tahunAjaran.push({
      legacyId,
      nama,
      mulai: asStr(row.mulai) ?? asStr(row.tanggal_mulai) ?? "2026-07-01",
      selesai: asStr(row.selesai) ?? asStr(row.tanggal_selesai) ?? "2027-06-30",
      aktif: asBool(row.aktif ?? row.is_active ?? row.status),
    });
  }

  const kelasRows = tabel.get("kelas") ?? [];
  const kelas: ImporKelas[] = [];
  const sekreKelasByUserId = new Map<number, number>();

  for (const row of kelasRows) {
    const legacyId = asNum(row.id);
    const namaRaw = asStr(row.nama_kelas) ?? asStr(row.nama);
    if (legacyId === null || !namaRaw) continue;
    const waliId = asNum(row.wali_kelas_id);
    const sekreId = asNum(row.sekretaris_id);
    if (sekreId !== null && !sekreKelasByUserId.has(sekreId)) {
      sekreKelasByUserId.set(sekreId, legacyId);
    }
    kelas.push({
      legacyId,
      nama: namaRaw.toUpperCase(),
      waliUsername: waliId !== null ? (usernameById.get(waliId) ?? null) : null,
    });
  }

  const petugas: ImporPetugas[] = [];
  for (const row of usersRows) {
    const id = asNum(row.id);
    const rawUser = asStr(row.username);
    if (!rawUser) continue;
    const username = rawUser.toLowerCase();
    const role = (asStr(row.role) ?? "").toLowerCase();
    const admin = role === "admin";
    const piket = role === "piket";
    const isSekre = role === "sekretaris";
    if (!admin && !piket && !isSekre) continue;
    const sekretarisKelasLegacyId = isSekre
      ? ((id !== null ? sekreKelasByUserId.get(id) : undefined) ?? asNum(row.kelas_id))
      : null;
    petugas.push({
      username,
      nama: asStr(row.nama_lengkap) ?? asStr(row.nama) ?? username,
      admin,
      piket,
      sekretarisKelasLegacyId,
    });
  }

  const siswa: ImporSiswa[] = [];
  const validSiswaIds = new Set<number>();
  for (const row of tabel.get("siswa") ?? []) {
    const legacyId = asNum(row.id);
    const nis = asStr(row.nis);
    const nama = asStr(row.nama_siswa) ?? asStr(row.nama) ?? "";
    if (!nis) {
      peringatan.push(`Siswa id=${legacyId ?? "?"} (${nama || "-"}) dilewati karena tanpa NIS.`);
      continue;
    }
    if (legacyId === null) continue;
    validSiswaIds.add(legacyId);
    siswa.push({
      legacyId,
      nis,
      nama,
      jenisKelamin: mapJenisKelamin(asStr(row.jenis_kelamin)),
      status: mapStatusSiswa(asStr(row.status)),
      kelasLegacyId: asNum(row.kelas_id),
    });
  }

  const presensi: ImporPresensi[] = [];
  const seenPresensi = new Set<string>();
  for (const row of tabel.get("absensi") ?? []) {
    const siswaLegacyId = asNum(row.siswa_id);
    const tanggal = asStr(row.tanggal);
    if (siswaLegacyId === null || !tanggal || !validSiswaIds.has(siswaLegacyId)) continue;
    const mapped = mapStatusPresensi(asStr(row.status));
    if (!mapped) continue;

    const key = `${siswaLegacyId}|${tanggal}`;
    if (seenPresensi.has(key)) {
      peringatan.push(`Catatan presensi ganda untuk siswa legacyId=${siswaLegacyId} pada ${tanggal} diabaikan.`);
      continue;
    }
    seenPresensi.add(key);

    presensi.push({
      siswaLegacyId,
      tanggal,
      status: mapped.status,
      terlambat: mapped.terlambat,
      jamDatang: formatJam(asStr(row.jam_datang)),
      keterangan: asStr(row.keterangan),
    });
  }

  const finalisasi: ImporFinalisasi[] = [];
  for (const row of tabel.get("verifikasi_kelas") ?? []) {
    const status = (asStr(row.status) ?? "").toLowerCase();
    if (status !== "selesai") continue;
    const kelasLegacyId = asNum(row.kelas_id);
    const tanggal = asStr(row.tanggal);
    if (kelasLegacyId === null || !tanggal) continue;
    finalisasi.push({
      kelasLegacyId,
      tanggal,
      pada: asStr(row.piket_at) ?? asStr(row.guru_at) ?? null,
    });
  }

  const libur: ImporLibur[] = [];
  for (const row of tabel.get("kalender_akademik") ?? []) {
    const jenis = (asStr(row.jenis) ?? "").toLowerCase();
    if (!jenis.includes("libur")) continue;
    const tanggal = asStr(row.tanggal);
    const keterangan = asStr(row.keterangan) ?? "Hari libur";
    if (!tanggal) continue;
    libur.push({ tanggal, keterangan });
  }

  const jadwal = tabel.get("pengaturan_jam_presensi") ?? [];

  return {
    tahunAjaran,
    kelas,
    siswa,
    petugas,
    presensi,
    finalisasi,
    libur,
    jadwal,
    akunPerluHumanis,
    peringatan,
  };
}
