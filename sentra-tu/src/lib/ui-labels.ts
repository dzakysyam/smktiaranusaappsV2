import { ROLE_LABEL } from "./roles";
import type { Actor } from "./workflow";

/**
 * Pemetaan label tampilan UI ke istilah akuntansi resmi yang tetap dipakai
 * pada sheet Definisi Excel dan payload integrasi Humanis.
 */
export const FINANCE_TERM_MAP = {
  billed: {
    uiLabel: "Tagihan",
    officialTerm: "Ditagihkan",
    definition: "Total nominal tagihan jatuh pada periode terpilih (SPP menurut bulan tagihan; Pangkal dan Kegiatan menurut tahun ajaran tagihan)",
  },
  received: {
    uiLabel: "Sudah dibayar",
    officialTerm: "Diterima",
    definition: "Total pembayaran berstatus DITERIMA atau VERIFIED untuk tagihan periode terpilih, tidak termasuk pembayaran dibatalkan",
  },
  cashInPeriod: {
    uiLabel: "Uang masuk",
    officialTerm: "Penerimaan kas periode",
    tooltip: "Termasuk pelunasan tunggakan dari periode sebelumnya",
    definition: "Total uang masuk berdasarkan tanggal pembayaran di rentang periode terpilih untuk tagihan periode mana pun",
  },
  arrears: {
    uiLabel: "Sisa tunggakan",
    officialTerm: "Tunggakan",
    definition: "Selisih antara total tagihan dan pembayaran diterima yang belum lunas",
  },
  realization: {
    uiLabel: "Realisasi",
    officialTerm: "Persentase realisasi",
    definition: "Perbandingan nominal sudah dibayar terhadap total tagihan pada periode terpilih",
  },
} as const;

export const STUDENT_PAYMENT_STATUS_LABEL = {
  Lunas: "Lunas",
  Sebagian: "Mencicil",
  "Belum bayar": "Belum bayar",
  "Tidak ada tagihan": "Belum ada tagihan",
} as const;

export const STUDENT_STATUS_LABEL: Record<string, string> = {
  AKTIF: "Aktif",
  LULUS: "Lulus",
  KELUAR: "Keluar",
  PINDAH: "Pindah",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  DITERIMA: "Diterima",
  VERIFIED: "Diterima",
  PENDING: "Menunggu cek",
  DIBATALKAN: "Dibatalkan",
  VOIDED: "Dibatalkan",
  REJECTED: "Ditolak",
};

export const JENIS_LABEL: Record<string, string> = {
  ALL: "Semua pembiayaan",
  PANGKAL: "Pangkal",
  SPP: "SPP",
  KEGIATAN: "Kegiatan",
};

const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const BULAN_PANJANG = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

/** Format uang resmi UI SENTRA tanpa spasi setelah Rp: "Rp1.250.000". */
export function formatRupiah(n: number): string {
  const rounded = Math.round(n || 0);
  const abs = new Intl.NumberFormat("id-ID").format(Math.abs(rounded));
  return rounded < 0 ? `-Rp${abs}` : `Rp${abs}`;
}

/** Format ringkas sumbu grafik: "Rp5 jt", "Rp750 rb", "Rp0". */
export function formatRupiahCompact(n: number): string {
  const abs = Math.abs(n || 0);
  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toFixed(abs % 1_000_000_000 === 0 ? 0 : 1).replace(".", ",");
    return `Rp${val} M`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1).replace(".", ",");
    return `Rp${val} jt`;
  }
  if (abs >= 1_000) {
    const val = Math.round(abs / 1_000);
    return `Rp${val} rb`;
  }
  return `Rp${abs}`;
}

/** Format tanggal singkat Indonesia: "2 Des 2026". */
export function formatDateShort(input: Date | string): string {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "-";
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).formatToParts(d);
  const day = Number(parts.find(p => p.type === "day")?.value ?? "1");
  const month = Number(parts.find(p => p.type === "month")?.value ?? "1");
  const year = parts.find(p => p.type === "year")?.value ?? "";
  return `${day} ${BULAN_PENDEK[Math.max(0, Math.min(11, month - 1))]} ${year}`;
}

/** Format bulan "2026-07" -> "Juli 2026". */
export function formatMonthLong(yyyyMm: string): string {
  const m = yyyyMm.match(/^(\d{4})-(\d{2})$/);
  if (!m) return yyyyMm;
  const idx = Number(m[2]) - 1;
  if (idx < 0 || idx > 11) return yyyyMm;
  return `${BULAN_PANJANG[idx]} ${m[1]}`;
}

/** Format persentase Indonesia koma: 64.6 -> "64,6%". */
export function formatPercentId(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct)) return "Belum ada tagihan";
  const rounded = Math.round(pct * 10) / 10;
  return `${String(rounded).replace(".", ",")}%`;
}

/** Nama tampil akun di header (tidak membocorkan ID mentah humanis:nip:...). */
export function formatActorName(actor: Pick<Actor, "role" | "displayName"> & { subject?: string }): string {
  const cleaned = actor.displayName?.trim();
  if (cleaned) return cleaned;
  const sub = actor.subject?.trim() ?? "";
  if (sub && !sub.includes(":") && !/^\d{8,}$/.test(sub)) {
    return sub;
  }
  return ROLE_LABEL[actor.role];
}

export function isDemoModeActive(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.SEED_DEMO === "true";
}
