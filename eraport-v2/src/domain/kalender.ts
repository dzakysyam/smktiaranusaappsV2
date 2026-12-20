/**
 * Kalender akademik: locale id-ID, zona Asia/Jakarta (UTC+7, tanpa DST), minggu dimulai Senin.
 * Tanggal disimpan sebagai string YYYY-MM-DD agar tidak bergeser karena zona waktu peramban.
 */

export const ZONA = "Asia/Jakarta";
export const NAMA_HARI_PENDEK = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;
export const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
] as const;

export const KATEGORI_AGENDA = ["UJIAN", "TENGGAT_NILAI", "REVIEW_RAPOR", "PEMBAGIAN_RAPOR", "REMEDIAL_SUSULAN", "LAINNYA"] as const;
export type KategoriAgenda = (typeof KATEGORI_AGENDA)[number];

export const LABEL_KATEGORI_AGENDA: Readonly<Record<KategoriAgenda, string>> = {
  UJIAN: "Ujian",
  TENGGAT_NILAI: "Tenggat nilai",
  REVIEW_RAPOR: "Review rapor",
  PEMBAGIAN_RAPOR: "Pembagian rapor",
  REMEDIAL_SUSULAN: "Remedial/susulan",
  LAINNYA: "Agenda akademik",
};

export type Agenda = {
  readonly id: string;
  readonly periodeId: string;
  readonly judul: string;
  readonly kategori: KategoriAgenda;
  readonly mulai: string;
  readonly selesai: string;
  readonly keterangan: string | null;
  readonly dibatalkan: boolean;
  /** Dokumen/keputusan sekolah asal agenda, mis. "SK Kalender Pendidikan 2026/2027". */
  readonly sumber: string;
};

export function tanggalJakarta(now: Date): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function keTanggal(tahun: number, bulan1: number, hari: number): string {
  return `${tahun}-${pad(bulan1)}-${pad(hari)}`;
}

/** bulan1: 1-12. Mengembalikan tahun/bulan baru setelah digeser. */
export function geserBulan(tahun: number, bulan1: number, delta: number): { tahun: number; bulan: number } {
  const total = tahun * 12 + (bulan1 - 1) + delta;
  return { tahun: Math.floor(total / 12), bulan: (((total % 12) + 12) % 12) + 1 };
}

export type SelKalender = { readonly tanggal: string; readonly hari: number; readonly diBulanIni: boolean };

/** Kisi bulan Senin-Minggu; 4, 5, atau 6 baris tergantung bulan. */
export function kisiBulan(tahun: number, bulan1: number): SelKalender[][] {
  const awal = new Date(Date.UTC(tahun, bulan1 - 1, 1));
  const hariPertama = (awal.getUTCDay() + 6) % 7; // 0 = Senin
  const jumlahHari = new Date(Date.UTC(tahun, bulan1, 0)).getUTCDate();
  const sel: SelKalender[] = [];
  for (let i = -hariPertama; sel.length % 7 !== 0 || i < jumlahHari; i++) {
    const d = new Date(Date.UTC(tahun, bulan1 - 1, 1 + i));
    sel.push({ tanggal: d.toISOString().slice(0, 10), hari: d.getUTCDate(), diBulanIni: i >= 0 && i < jumlahHari });
  }
  const baris: SelKalender[][] = [];
  for (let i = 0; i < sel.length; i += 7) baris.push(sel.slice(i, i + 7));
  return baris;
}

export function agendaPadaTanggal(agenda: readonly Agenda[], tanggal: string): Agenda[] {
  return agenda.filter((a) => a.mulai <= tanggal && tanggal <= a.selesai);
}

export function agendaDalamBulan(agenda: readonly Agenda[], tahun: number, bulan1: number): Agenda[] {
  const awal = keTanggal(tahun, bulan1, 1);
  const akhir = keTanggal(tahun, bulan1, new Date(Date.UTC(tahun, bulan1, 0)).getUTCDate());
  return agenda
    .filter((a) => a.mulai <= akhir && a.selesai >= awal)
    .sort((a, b) => a.mulai.localeCompare(b.mulai) || a.judul.localeCompare(b.judul, "id"));
}

export function formatTanggal(t: string, opsi: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }): string {
  const [y, m, d] = t.split("-").map(Number);
  if (!y || !m || !d) return t;
  // Jam 12.00 UTC agar tanggal tidak bergeser di zona mana pun saat diformat ke Asia/Jakarta.
  return new Intl.DateTimeFormat("id-ID", { ...opsi, timeZone: ZONA }).format(new Date(Date.UTC(y, m - 1, d, 12)));
}

export function formatRentang(mulai: string, selesai: string): string {
  if (mulai === selesai) return formatTanggal(mulai);
  return `${formatTanggal(mulai, { day: "numeric", month: "short" })} – ${formatTanggal(selesai, { day: "numeric", month: "short", year: "numeric" })}`;
}

export function formatJam(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", { timeZone: ZONA, hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) + " WIB";
}

/** Tanggal (zona Jakarta) dari stempel waktu ISO, diformat id-ID. */
export function formatTanggalIso(iso: string, opsi: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }): string {
  return formatTanggal(tanggalJakarta(new Date(iso)), opsi);
}
