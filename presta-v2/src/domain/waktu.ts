/**
 * Semua waktu presensi memakai jam server dalam zona waktu sekolah (Asia/Jakarta, WIB).
 * Tanggal disimpan sebagai teks "YYYY-MM-DD" agar tidak bergeser karena zona waktu database.
 */
export const ZONA_SEKOLAH = "Asia/Jakarta";

const fmtBagian = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_SEKOLAH,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});

const HARI_KE_ANGKA: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export type WaktuSekolah = {
  /** "YYYY-MM-DD" di WIB. */
  readonly tanggal: string;
  /** 1 = Senin ... 7 = Minggu. */
  readonly hari: number;
  /** Menit sejak 00:00 WIB. */
  readonly menit: number;
  /** "HH:MM:SS" di WIB. */
  readonly jam: string;
};

export function waktuSekolah(now: Date): WaktuSekolah {
  const parts: Record<string, string> = {};
  for (const p of fmtBagian.formatToParts(now)) parts[p.type] = p.value;
  const jam = `${parts.hour}:${parts.minute}:${parts.second}`;
  return {
    tanggal: `${parts.year}-${parts.month}-${parts.day}`,
    hari: HARI_KE_ANGKA[parts.weekday ?? "Mon"] ?? 1,
    menit: Number(parts.hour) * 60 + Number(parts.minute),
    jam,
  };
}

/** "07:05" -> 425. Melempar galat untuk format yang tidak valid. */
export function jamKeMenit(jam: string): number {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(jam.trim());
  if (!m) throw new Error(`Format jam tidak valid: ${jam}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

export function menitKeJam(menit: number): string {
  const h = Math.floor(menit / 60);
  const m = menit % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function isTanggal(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Tanggal + n hari (n boleh negatif), tetap "YYYY-MM-DD". */
export function geserTanggal(tanggal: string, n: number): string {
  const d = new Date(`${tanggal}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 1 = Senin ... 7 = Minggu untuk tanggal "YYYY-MM-DD". */
export function hariDariTanggal(tanggal: string): number {
  const d = new Date(`${tanggal}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

/** Daftar tanggal dari..sampai (inklusif). Dibatasi 400 hari agar laporan tidak meledak. */
export function rentangTanggal(dari: string, sampai: string): string[] {
  const out: string[] = [];
  let t = dari;
  while (t <= sampai && out.length < 400) {
    out.push(t);
    t = geserTanggal(t, 1);
  }
  return out;
}

export const NAMA_HARI = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"] as const;
export const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
] as const;

/** "2026-12-08" -> "Selasa, 8 Desember 2026". */
export function formatTanggalPanjang(tanggal: string): string {
  const [y, m, d] = tanggal.split("-").map(Number);
  return `${NAMA_HARI[hariDariTanggal(tanggal)]}, ${d} ${NAMA_BULAN[(m ?? 1) - 1]} ${y}`;
}

/** Jam WIB "HH:MM" dari ISO. */
export function jamWib(iso: string | Date | null | undefined): string | null {
  if (!iso) return null;
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return null;
  return waktuSekolah(d).jam.slice(0, 5);
}

/** Senin pada minggu yang sama. */
export function awalMinggu(tanggal: string): string {
  return geserTanggal(tanggal, 1 - hariDariTanggal(tanggal));
}

export function awalBulan(tanggal: string): string {
  return `${tanggal.slice(0, 7)}-01`;
}

export function akhirBulan(tanggal: string): string {
  const [y, m] = tanggal.split("-").map(Number);
  const d = new Date(Date.UTC(y ?? 2026, m ?? 1, 0));
  return d.toISOString().slice(0, 10);
}
