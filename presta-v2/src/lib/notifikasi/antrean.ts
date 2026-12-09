import { jamWib } from "@/domain/waktu";
import {
  PENGATURAN_NOTIFIKASI_BAWAAN,
  susunPesan,
  type JenisNotifikasi,
  type PengaturanNotifikasi,
} from "@/domain/kontak";
import type { PrestaStore } from "../store/types";
import { bacaKonfigNotifikasi, GalatKirim, kirimEmail, kirimWa, type KonfigNotifikasi } from "./penyedia";

export const KUNCI_PENGATURAN = "notifikasi.jenis";
/** Pesan yang tertahan lebih lama dari ini tidak dikirim lagi (mis. cron mati semalaman). */
export const UMUR_MAKS_MS = 6 * 60 * 60 * 1000;
export const MAKS_PERCOBAAN = 5;

export async function ambilPengaturanNotifikasi(store: PrestaStore): Promise<PengaturanNotifikasi> {
  const tersimpan = await store.ambilPengaturan<Partial<PengaturanNotifikasi>>(KUNCI_PENGATURAN);
  return { ...PENGATURAN_NOTIFIKASI_BAWAAN, ...(tersimpan ?? {}) };
}

export type Kejadian = {
  readonly jenis: JenisNotifikasi;
  readonly siswaId: string;
  readonly tanggal: string;
  /** ISO waktu kejadian (jam masuk/pulang). */
  readonly pada?: string | null;
  readonly menitTerlambat?: number;
};

/**
 * Memasukkan pesan ke antrean untuk setiap kontak orang tua yang sudah memberi persetujuan.
 * Tidak pernah melempar galat ke pemanggil: notifikasi tidak boleh menggagalkan presensi.
 */
export async function antreKejadian(store: PrestaStore, kejadian: readonly Kejadian[], konfig: KonfigNotifikasi = bacaKonfigNotifikasi(), now = new Date()): Promise<number> {
  if (!konfig.aktif || (!konfig.wa && !konfig.email) || kejadian.length === 0) return 0;
  try {
    const pengaturan = await ambilPengaturanNotifikasi(store);
    const relevan = kejadian.filter((k) => pengaturan[k.jenis]);
    if (!relevan.length) return 0;
    const ids = [...new Set(relevan.map((k) => k.siswaId))];
    const [kontak, siswa, kelas] = await Promise.all([store.daftarKontak(ids), store.daftarSiswa({ ids }), store.daftarKelas()]);
    const petaSiswa = new Map(siswa.map((s) => [s.id, s]));
    const petaKelas = new Map(kelas.map((k) => [k.id, k.nama]));
    let n = 0;
    for (const k of relevan) {
      const s = petaSiswa.get(k.siswaId);
      if (!s) continue;
      const pesan = susunPesan(k.jenis, {
        namaSekolah: konfig.namaSekolah,
        namaSiswa: s.nama,
        kelas: petaKelas.get(s.kelasId ?? "") ?? null,
        tanggal: k.tanggal,
        jam: jamWib(k.pada ?? null),
        menitTerlambat: k.menitTerlambat,
      });
      for (const c of kontak) {
        if (c.siswaId !== s.id || !c.persetujuanPada) continue;
        const tujuan: { kanal: "WA" | "EMAIL"; ke: string }[] = [];
        if (konfig.wa && c.kirimWa && c.noWa) tujuan.push({ kanal: "WA", ke: c.noWa });
        if (konfig.email && c.kirimEmail && c.email) tujuan.push({ kanal: "EMAIL", ke: c.email });
        for (const t of tujuan) {
          const baru = await store.antreNotifikasi({
            kunci: `${k.jenis}|${s.id}|${k.tanggal}|${t.kanal}|${t.ke}`.slice(0, 200),
            kanal: t.kanal,
            tujuan: t.ke,
            subjek: pesan.subjek,
            isi: pesan.isi,
            siswaId: s.id,
            jenis: k.jenis,
            status: "MENUNGGU",
            percobaan: 0,
            berikutnya: now.toISOString(),
            galatTerakhir: null,
            dibuatPada: now.toISOString(),
            terkirimPada: null,
          });
          if (baru) n += 1;
        }
      }
    }
    return n;
  } catch (e) {
    console.error("[presta] gagal mengantrekan notifikasi", e instanceof Error ? e.message : e);
    return 0;
  }
}

type OpsiKirim = { batas?: number; now?: () => Date; fetchImpl?: typeof fetch; tidur?: (ms: number) => Promise<void> };

/** Mengirim antrean yang sudah waktunya. Dipanggil tugas terjadwal tiap menit. */
export async function kirimAntreanNotifikasi(store: PrestaStore, konfig: KonfigNotifikasi = bacaKonfigNotifikasi(), opsi: OpsiKirim = {}) {
  const now = opsi.now ?? (() => new Date());
  const tidur = opsi.tidur ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const siap = await store.daftarNotifikasiSiap(now().toISOString(), opsi.batas ?? 30);
  const hasil = { terkirim: 0, gagal: 0, diulang: 0 };
  let waSebelumnya = false;
  for (const n of siap) {
    const umur = now().getTime() - new Date(n.dibuatPada).getTime();
    if (umur > UMUR_MAKS_MS) {
      await store.perbaruiNotifikasi(n.id, { status: "GAGAL", galatTerakhir: "Kedaluwarsa: tertahan lebih dari 6 jam, tidak dikirim." });
      hasil.gagal += 1;
      continue;
    }
    try {
      if (n.kanal === "WA") {
        if (!konfig.wa) throw new GalatKirim("Penyedia WhatsApp belum diatur.", false);
        if (waSebelumnya && konfig.jedaWaMs) await tidur(konfig.jedaWaMs);
        waSebelumnya = true;
        await kirimWa(konfig.wa, n.tujuan, n.isi, opsi.fetchImpl);
      } else {
        if (!konfig.email) throw new GalatKirim("SMTP sekolah belum diatur.", false);
        await kirimEmail(konfig.email, n.tujuan, n.subjek, n.isi);
      }
      await store.perbaruiNotifikasi(n.id, { status: "TERKIRIM", percobaan: n.percobaan + 1, terkirimPada: now().toISOString(), galatTerakhir: null });
      hasil.terkirim += 1;
    } catch (e) {
      const sementara = e instanceof GalatKirim ? e.sementara : true;
      const percobaan = n.percobaan + 1;
      const pesan = (e instanceof Error ? e.message : "Galat tak dikenal").slice(0, 300);
      if (sementara && percobaan < MAKS_PERCOBAAN) {
        const jeda = Math.min(60, 2 ** percobaan) * 60_000;
        await store.perbaruiNotifikasi(n.id, { percobaan, berikutnya: new Date(now().getTime() + jeda).toISOString(), galatTerakhir: pesan });
        hasil.diulang += 1;
      } else {
        await store.perbaruiNotifikasi(n.id, { status: "GAGAL", percobaan, galatTerakhir: pesan });
        hasil.gagal += 1;
      }
    }
  }
  return { ...hasil, diproses: siap.length };
}
