import { createHash, randomBytes } from "node:crypto";
import { punyaIzin, type Aktor } from "@/domain/akses";
import {
  emailValid,
  HUBUNGAN,
  JENIS_NOTIFIKASI,
  MAKS_KONTAK_PER_SISWA,
  normalisasiNoWa,
  samarkanEmail,
  samarkanNo,
  susunPesan,
  type Hubungan,
  type PengaturanNotifikasi,
} from "@/domain/kontak";
import { waktuSekolah } from "@/domain/waktu";
import { GalatLayanan } from "./layanan";
import { ambilPengaturanNotifikasi, KUNCI_PENGATURAN } from "./notifikasi/antrean";
import { bacaKonfigNotifikasi, GalatKirim, kirimEmail, kirimWa, ringkasKonfig, type KonfigNotifikasi } from "./notifikasi/penyedia";
import type { KontakOrangTua, PrestaStore, Siswa } from "./store/types";

/** Tautan untuk orang tua berlaku 14 hari dan bisa dipakai paling banyak 3 kali (ayah, ibu, wali). */
export const UMUR_TAUTAN_HARI = 14;
export const MAKS_PAKAI_TAUTAN = 3;

const hashKode = (kode: string) => createHash("sha256").update(`presta-kontak:${kode}`).digest("hex");

async function siswaDalamAkses(store: PrestaStore, aktor: Aktor, siswaId: string): Promise<Siswa> {
  if (!punyaIzin(aktor, "kontak.kelola")) throw new GalatLayanan(403, "AKSES_DITOLAK", "Kontak orang tua hanya bisa dikelola Admin Presta, Kepala Sekolah, dan wali kelas.");
  const siswa = await store.ambilSiswa(siswaId);
  if (!siswa) throw new GalatLayanan(404, "SISWA_TIDAK_ADA", "Siswa tidak ditemukan.");
  if (!aktor.admin && !aktor.kepalaSekolah && !(siswa.kelasId && aktor.waliKelasIds.includes(siswa.kelasId))) {
    throw new GalatLayanan(403, "DI_LUAR_KELAS", "Siswa ini bukan anggota kelas binaan Anda.");
  }
  return siswa;
}

export type InputKontak = {
  readonly nama: string;
  readonly hubungan: Hubungan;
  readonly noWa: string | null;
  readonly email: string | null;
  readonly kirimWa: boolean;
  readonly kirimEmail: boolean;
};

function rapikan(input: InputKontak) {
  const nama = input.nama.trim().replace(/\s+/g, " ");
  if (nama.length < 2 || nama.length > 80) throw new GalatLayanan(400, "NAMA_TIDAK_VALID", "Nama orang tua 2–80 karakter.");
  if (!(HUBUNGAN as readonly string[]).includes(input.hubungan)) throw new GalatLayanan(400, "HUBUNGAN_TIDAK_VALID", "Pilih hubungan: Ayah, Ibu, atau Wali.");
  const noWa = input.noWa?.trim() ? normalisasiNoWa(input.noWa) : null;
  if (input.noWa?.trim() && !noWa) throw new GalatLayanan(400, "NOMOR_TIDAK_VALID", "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.");
  const email = input.email?.trim() ? input.email.trim().toLowerCase() : null;
  if (email && !emailValid(email)) throw new GalatLayanan(400, "EMAIL_TIDAK_VALID", "Alamat email tidak valid.");
  if (!noWa && !email) throw new GalatLayanan(400, "KONTAK_KOSONG", "Isi nomor WhatsApp atau email.");
  const kirimWa = Boolean(input.kirimWa && noWa);
  const kirimEmail = Boolean(input.kirimEmail && email);
  return { nama, hubungan: input.hubungan, noWa, email, kirimWa, kirimEmail };
}

export async function kontakSiswa(store: PrestaStore, aktor: Aktor, siswaId: string, now = new Date(), konfig: KonfigNotifikasi = bacaKonfigNotifikasi()) {
  const siswa = await siswaDalamAkses(store, aktor, siswaId);
  const [kontak, tautan] = await Promise.all([store.daftarKontak([siswa.id]), store.daftarTautanAktif(siswa.id, now.toISOString())]);
  return {
    siswaId: siswa.id,
    kontak,
    tautanAktif: tautan.map((t) => ({ id: t.id, kedaluwarsaPada: t.kedaluwarsaPada, jumlahPakai: t.jumlahPakai, maksPakai: MAKS_PAKAI_TAUTAN })),
    notifikasi: ringkasKonfig(konfig),
    maksKontak: MAKS_KONTAK_PER_SISWA,
  };
}

export async function simpanKontakPetugas(
  store: PrestaStore,
  aktor: Aktor,
  input: InputKontak & { id?: string | null; siswaId: string; persetujuan: boolean },
  now = new Date(),
): Promise<KontakOrangTua> {
  const siswa = await siswaDalamAkses(store, aktor, input.siswaId);
  const data = rapikan(input);
  const ada = await store.daftarKontak([siswa.id]);
  const lama = input.id ? ada.find((k) => k.id === input.id) : undefined;
  if (input.id && !lama) throw new GalatLayanan(404, "KONTAK_TIDAK_ADA", "Kontak tidak ditemukan.");
  if (!lama && ada.length >= MAKS_KONTAK_PER_SISWA) throw new GalatLayanan(409, "KONTAK_PENUH", `Maksimal ${MAKS_KONTAK_PER_SISWA} kontak per siswa.`);
  if (data.noWa && ada.some((k) => k.noWa === data.noWa && k.id !== lama?.id)) throw new GalatLayanan(409, "NOMOR_SUDAH_ADA", "Nomor ini sudah terdaftar untuk siswa ini.");
  const pada = now.toISOString();
  return store.simpanKontak({
    id: lama?.id,
    siswaId: siswa.id,
    ...data,
    sumber: lama?.sumber === "ORANG_TUA" && lama.noWa === data.noWa && lama.email === data.email ? "ORANG_TUA" : "PETUGAS",
    persetujuanPada: input.persetujuan ? (lama?.persetujuanPada ?? pada) : null,
    dibuatPada: lama?.dibuatPada ?? pada,
    diperbaruiPada: pada,
    diperbaruiOleh: aktor.username,
  });
}

export async function hapusKontak(store: PrestaStore, aktor: Aktor, id: string) {
  const k = await store.ambilKontak(id);
  if (!k) throw new GalatLayanan(404, "KONTAK_TIDAK_ADA", "Kontak tidak ditemukan.");
  await siswaDalamAkses(store, aktor, k.siswaId);
  await store.hapusKontak(id);
}

/** Membuat tautan baru untuk orang tua (tautan lama siswa ini otomatis dicabut). Kode hanya ditampilkan sekali. */
export async function buatTautanKontak(store: PrestaStore, aktor: Aktor, siswaId: string, now = new Date()) {
  const siswa = await siswaDalamAkses(store, aktor, siswaId);
  const pada = now.toISOString();
  await store.cabutTautanSiswa(siswa.id, pada);
  const kode = randomBytes(18).toString("base64url");
  const kedaluwarsaPada = new Date(now.getTime() + UMUR_TAUTAN_HARI * 86_400_000).toISOString();
  await store.simpanTautan({ siswaId: siswa.id, kodeHash: hashKode(kode), dibuatOleh: aktor.username, dibuatPada: pada, kedaluwarsaPada, dicabutPada: null, jumlahPakai: 0 });
  return { kode, kedaluwarsaPada, maksPakai: MAKS_PAKAI_TAUTAN };
}

export async function cabutTautanKontak(store: PrestaStore, aktor: Aktor, siswaId: string, now = new Date()) {
  const siswa = await siswaDalamAkses(store, aktor, siswaId);
  return { dicabut: await store.cabutTautanSiswa(siswa.id, now.toISOString()) };
}

const KODE_POLA = /^[A-Za-z0-9_-]{20,40}$/;

async function tautanBerlaku(store: PrestaStore, kode: string, now: Date) {
  if (!KODE_POLA.test(kode)) return null;
  const t = await store.tautanDenganHash(hashKode(kode));
  if (!t || t.dicabutPada || t.kedaluwarsaPada <= now.toISOString() || t.jumlahPakai >= MAKS_PAKAI_TAUTAN) return null;
  return t;
}

/** Info untuk halaman publik orang tua: hanya nama siswa dan kelas, supaya orang tua yakin tautannya benar. */
export async function infoTautan(store: PrestaStore, kode: string, now = new Date()) {
  const t = await tautanBerlaku(store, kode, now);
  if (!t) throw new GalatLayanan(404, "TAUTAN_TIDAK_BERLAKU", "Tautan tidak berlaku atau sudah kedaluwarsa. Minta tautan baru ke wali kelas.");
  const siswa = await store.ambilSiswa(t.siswaId);
  if (!siswa || siswa.status !== "AKTIF") throw new GalatLayanan(404, "TAUTAN_TIDAK_BERLAKU", "Tautan tidak berlaku. Minta tautan baru ke wali kelas.");
  const kelas = siswa.kelasId ? await store.ambilKelas(siswa.kelasId) : null;
  return { namaSiswa: siswa.nama, kelas: kelas?.nama ?? null, kedaluwarsaPada: t.kedaluwarsaPada, sisaPakai: MAKS_PAKAI_TAUTAN - t.jumlahPakai };
}

export async function isiKontakOrangTua(store: PrestaStore, kode: string, input: InputKontak & { setuju: boolean }, now = new Date()) {
  if (input.setuju !== true) throw new GalatLayanan(400, "PERSETUJUAN_WAJIB", "Centang persetujuan untuk menerima pesan dari sekolah.");
  const t = await tautanBerlaku(store, kode, now);
  if (!t) throw new GalatLayanan(404, "TAUTAN_TIDAK_BERLAKU", "Tautan tidak berlaku atau sudah kedaluwarsa. Minta tautan baru ke wali kelas.");
  const data = rapikan(input);
  if (!data.kirimWa && !data.kirimEmail) throw new GalatLayanan(400, "KANAL_KOSONG", "Pilih minimal satu cara menerima pesan.");
  const ada = await store.daftarKontak([t.siswaId]);
  const sama = ada.find((k) => (data.noWa && k.noWa === data.noWa) || (data.email && k.email === data.email)) ?? ada.find((k) => k.hubungan === data.hubungan && k.sumber === "ORANG_TUA");
  if (!sama && ada.length >= MAKS_KONTAK_PER_SISWA) throw new GalatLayanan(409, "KONTAK_PENUH", "Kontak untuk siswa ini sudah penuh. Hubungi wali kelas.");
  if (!(await store.pakaiTautan(t.id, now.toISOString(), MAKS_PAKAI_TAUTAN))) {
    throw new GalatLayanan(404, "TAUTAN_TIDAK_BERLAKU", "Tautan sudah dipakai sampai batas. Minta tautan baru ke wali kelas.");
  }
  const pada = now.toISOString();
  const k = await store.simpanKontak({
    id: sama?.id,
    siswaId: t.siswaId,
    ...data,
    sumber: "ORANG_TUA",
    persetujuanPada: pada,
    dibuatPada: sama?.dibuatPada ?? pada,
    diperbaruiPada: pada,
    diperbaruiOleh: "orang-tua-lewat-tautan",
  });
  return { noWa: k.noWa ? samarkanNo(k.noWa) : null, email: k.email ? samarkanEmail(k.email) : null, kirimWa: k.kirimWa, kirimEmail: k.kirimEmail };
}

// ---------------------------------------------------------------------------
// Pengaturan notifikasi (admin)

export async function statusNotifikasi(store: PrestaStore, aktor: Aktor, now = new Date(), konfig: KonfigNotifikasi = bacaKonfigNotifikasi()) {
  if (!punyaIzin(aktor, "pengaturan")) throw new GalatLayanan(403, "AKSES_DITOLAK", "Hanya admin PRESTA.");
  const sejak = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const [jenis, hitung, terbaru] = await Promise.all([ambilPengaturanNotifikasi(store), store.hitungNotifikasi(sejak), store.daftarNotifikasiTerbaru(15)]);
  return {
    konfig: ringkasKonfig(konfig),
    jenis,
    tujuhHari: hitung,
    terbaru: terbaru.map((n) => ({
      id: n.id,
      kanal: n.kanal,
      tujuan: n.kanal === "WA" ? samarkanNo(n.tujuan) : samarkanEmail(n.tujuan),
      jenis: n.jenis,
      status: n.status,
      percobaan: n.percobaan,
      galatTerakhir: n.galatTerakhir,
      dibuatPada: n.dibuatPada,
      terkirimPada: n.terkirimPada,
    })),
  };
}

export async function simpanJenisNotifikasi(store: PrestaStore, aktor: Aktor, jenis: Partial<PengaturanNotifikasi>) {
  if (!punyaIzin(aktor, "pengaturan")) throw new GalatLayanan(403, "AKSES_DITOLAK", "Hanya admin PRESTA.");
  const lama = await ambilPengaturanNotifikasi(store);
  const baru = { ...lama };
  for (const j of JENIS_NOTIFIKASI) if (typeof jenis[j] === "boolean") baru[j] = jenis[j]!;
  await store.simpanPengaturan(KUNCI_PENGATURAN, baru);
  return baru;
}

/** Kirim pesan uji langsung (tanpa antrean) ke nomor/email yang diketik admin. */
export async function kirimUji(_store: PrestaStore, aktor: Aktor, input: { kanal: "WA" | "EMAIL"; tujuan: string }, now = new Date(), konfig: KonfigNotifikasi = bacaKonfigNotifikasi(), fetchImpl?: typeof fetch) {
  if (!punyaIzin(aktor, "pengaturan")) throw new GalatLayanan(403, "AKSES_DITOLAK", "Hanya admin PRESTA.");
  const pesan = susunPesan("UJI", { namaSekolah: konfig.namaSekolah, namaSiswa: "-", kelas: null, tanggal: waktuSekolah(now).tanggal });
  try {
    if (input.kanal === "WA") {
      if (!konfig.wa) throw new GalatLayanan(409, "WA_BELUM_DIATUR", "Penyedia WhatsApp belum diatur di server (NOTIF_WA_PENYEDIA dan NOTIF_WA_TOKEN).");
      const no = normalisasiNoWa(input.tujuan);
      if (!no) throw new GalatLayanan(400, "NOMOR_TIDAK_VALID", "Nomor WhatsApp tidak valid.");
      await kirimWa(konfig.wa, no, pesan.isi, fetchImpl);
      return { terkirim: true, tujuan: samarkanNo(no) };
    }
    if (!konfig.email) throw new GalatLayanan(409, "SMTP_BELUM_DIATUR", "SMTP sekolah belum diatur di server (SMTP_HOST dan SMTP_FROM).");
    const email = input.tujuan.trim().toLowerCase();
    if (!emailValid(email)) throw new GalatLayanan(400, "EMAIL_TIDAK_VALID", "Alamat email tidak valid.");
    await kirimEmail(konfig.email, email, pesan.subjek, pesan.isi);
    return { terkirim: true, tujuan: samarkanEmail(email) };
  } catch (e) {
    if (e instanceof GalatKirim) throw new GalatLayanan(502, "PENGIRIMAN_GAGAL", e.message);
    throw e;
  }
}
