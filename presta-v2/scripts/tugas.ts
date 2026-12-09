/**
 * Tugas terjadwal PRESTA (jalankan dari cron DirectAdmin / systemd timer, bukan dari HTTP).
 *
 *   npm run tugas:kirim-laporan   # tiap jam: susun ringkasan bulanan, kirim antrean ke Humanis
 *   npm run tugas:finalisasi      # tiap hari 17:30 WIB, hanya bila PRESTA_FINALISASI_OTOMATIS=1
 *   npm run tugas:kirim-notifikasi  # tiap menit: kirim antrean pesan ke orang tua (hanya bila NOTIF_AKTIF=1)
 *
 * Finalisasi otomatis hanya untuk kelas yang belum difinalisasi guru piket dan tidak punya
 * pengajuan menunggu. Kelas yang masih punya pengajuan dilewati dan dilaporkan.
 */
import { PrismaClient } from "@prisma/client";
import { bentukAktor, TUGAS_KOSONG } from "../src/domain/akses";
import { waktuSekolah } from "../src/domain/waktu";
import { finalisasiKelas, GalatLayanan } from "../src/lib/layanan";
import { antreRingkasan, kirimAntrean } from "../src/lib/laporan-humanis";
import { kirimAntreanNotifikasi } from "../src/lib/notifikasi/antrean";
import { bacaKonfigNotifikasi } from "../src/lib/notifikasi/penyedia";
import { buatStorePrisma } from "../src/lib/store/prisma-store";

async function main() {
  const tugas = process.argv[2];
  const db = new PrismaClient();
  const store = buatStorePrisma(db);
  try {
    if (tugas === "kirim-laporan") {
      const antre = await antreRingkasan(store);
      const kirim = await kirimAntrean(store);
      console.log(JSON.stringify({ tugas, diantrekan: antre.map((a) => `${a.periode} v${a.versi}`), ...kirim }));
      return;
    }
    if (tugas === "kirim-notifikasi") {
      const konfig = bacaKonfigNotifikasi();
      if (!konfig.aktif) {
        console.log(JSON.stringify({ tugas, dilewati: "NOTIF_AKTIF belum diaktifkan" }));
        return;
      }
      console.log(JSON.stringify({ tugas, ...(await kirimAntreanNotifikasi(store, konfig)) }));
      return;
    }
    if (tugas === "finalisasi") {
      if (process.env.PRESTA_FINALISASI_OTOMATIS !== "1") {
        console.log(JSON.stringify({ tugas, dilewati: "PRESTA_FINALISASI_OTOMATIS belum diaktifkan" }));
        return;
      }
      const sistem = bentukAktor({ sub: "sistem", username: "sistem", nama: "Finalisasi otomatis", peran: ["GURU"] }, { ...TUGAS_KOSONG, piket: true });
      const tanggal = waktuSekolah(new Date()).tanggal;
      const kelas = (await store.daftarKelas()).filter((k) => k.aktif);
      const hasil: Record<string, string> = {};
      for (const k of kelas) {
        try {
          const f = await finalisasiKelas(store, sistem, { kelasId: k.id, tanggal });
          hasil[k.nama] = `final, ${f.dibuat} tanpa keterangan`;
        } catch (e) {
          hasil[k.nama] = e instanceof GalatLayanan ? e.kode : "GALAT";
        }
      }
      console.log(JSON.stringify({ tugas, tanggal, hasil }));
      return;
    }
    console.error("Pakai: tsx scripts/tugas.ts kirim-laporan | finalisasi | kirim-notifikasi");
    process.exitCode = 2;
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
