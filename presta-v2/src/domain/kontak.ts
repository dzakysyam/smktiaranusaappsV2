import { formatTanggalPanjang } from "./waktu";

/**
 * Kontak orang tua dan isi pesan notifikasi.
 * Nomor WhatsApp disimpan dalam bentuk internasional tanpa tanda plus (contoh 6281234567890).
 */

export const HUBUNGAN = ["AYAH", "IBU", "WALI"] as const;
export type Hubungan = (typeof HUBUNGAN)[number];
export const LABEL_HUBUNGAN: Record<Hubungan, string> = { AYAH: "Ayah", IBU: "Ibu", WALI: "Wali" };

/** Maksimal kontak per siswa (ayah, ibu, wali). */
export const MAKS_KONTAK_PER_SISWA = 3;

/** 08xx / +628xx / 628xx / 8xx menjadi 628xx. Null bila bukan nomor ponsel Indonesia yang wajar. */
export function normalisasiNoWa(masukan: string | null | undefined): string | null {
  if (!masukan) return null;
  let d = masukan.replace(/[\s\-().]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (!/^\d+$/.test(d)) return null;
  if (d.startsWith("0")) d = `62${d.slice(1)}`;
  else if (d.startsWith("8")) d = `62${d}`;
  if (!d.startsWith("628")) return null;
  // 62 + 8 + 8..11 digit = 11..14 digit total
  if (d.length < 11 || d.length > 14) return null;
  return d;
}

/** Tampilan nomor yang disamarkan, misalnya 62812****7890. */
export function samarkanNo(no: string): string {
  if (no.length < 8) return "****";
  return `${no.slice(0, 5)}${"*".repeat(Math.max(4, no.length - 9))}${no.slice(-4)}`;
}

export function samarkanEmail(email: string): string {
  const [nama, domain] = email.split("@");
  if (!nama || !domain) return "****";
  return `${nama.slice(0, 2)}${"*".repeat(Math.max(2, nama.length - 2))}@${domain}`;
}

export function emailValid(email: string | null | undefined): boolean {
  if (!email) return false;
  if (email.length > 160) return false;
  return /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(email);
}

export const JENIS_NOTIFIKASI = ["MASUK", "TERLAMBAT", "PULANG", "TANPA_KETERANGAN"] as const;
export type JenisNotifikasi = (typeof JENIS_NOTIFIKASI)[number];
export const LABEL_JENIS_NOTIFIKASI: Record<JenisNotifikasi | "UJI", string> = {
  MASUK: "Tiba tepat waktu",
  TERLAMBAT: "Tiba terlambat",
  PULANG: "Pulang",
  TANPA_KETERANGAN: "Tidak hadir tanpa keterangan",
  UJI: "Pesan uji",
};

export type PengaturanNotifikasi = Readonly<Record<JenisNotifikasi, boolean>>;
/** Bawaan: hanya kejadian yang perlu perhatian orang tua. */
export const PENGATURAN_NOTIFIKASI_BAWAAN: PengaturanNotifikasi = { MASUK: false, TERLAMBAT: true, PULANG: false, TANPA_KETERANGAN: true };

export type DataPesan = {
  readonly namaSekolah: string;
  readonly namaSiswa: string;
  readonly kelas: string | null;
  readonly tanggal: string;
  readonly jam?: string | null;
  readonly menitTerlambat?: number;
};

const PENUTUP = "Pesan otomatis PRESTA, tidak perlu dibalas. Untuk berhenti menerima pesan, hubungi wali kelas.";

/** Isi pesan polos (dipakai untuk WhatsApp dan badan email). */
export function susunPesan(jenis: JenisNotifikasi | "UJI", d: DataPesan): { subjek: string; isi: string } {
  const siapa = d.kelas ? `${d.namaSiswa} (${d.kelas})` : d.namaSiswa;
  const hari = formatTanggalPanjang(d.tanggal);
  let inti: string;
  let subjek: string;
  switch (jenis) {
    case "MASUK":
      subjek = `${d.namaSiswa} sudah tiba di sekolah`;
      inti = `${siapa} tercatat tiba di sekolah pukul ${d.jam} WIB, ${hari}.`;
      break;
    case "TERLAMBAT":
      subjek = `${d.namaSiswa} tiba terlambat`;
      inti = `${siapa} tercatat tiba pukul ${d.jam} WIB, ${hari}, terlambat ${d.menitTerlambat ?? 0} menit dari jam masuk.`;
      break;
    case "PULANG":
      subjek = `${d.namaSiswa} sudah pulang`;
      inti = `${siapa} tercatat pulang pukul ${d.jam} WIB, ${hari}.`;
      break;
    case "TANPA_KETERANGAN":
      subjek = `${d.namaSiswa} tidak tercatat hadir`;
      inti = `${siapa} tidak tercatat hadir pada ${hari} dan belum ada keterangan izin atau sakit. Bila ada keterangan, mohon kabari wali kelas.`;
      break;
    default:
      subjek = "Pesan uji PRESTA";
      inti = `Ini pesan uji dari PRESTA ${d.namaSekolah} pada ${hari}. Bila pesan ini sampai, pengaturan pengiriman sudah benar.`;
  }
  return { subjek: `${subjek} · ${d.namaSekolah}`, isi: `${d.namaSekolah}\n\n${inti}\n\n${PENUTUP}` };
}
