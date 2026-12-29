import { z } from "zod";
import { punyaIzin } from "@/domain/akses";
import { geserTanggal, waktuSekolah } from "@/domain/waktu";
import { bacaJson, jsonGalat, jsonOk, rute } from "@/lib/api";
import { aturWaliKelas, GalatLayanan, simpanJadwal, simpanKelas, simpanLibur, simpanPetugas } from "@/lib/layanan";

export const dynamic = "force-dynamic";

export const GET = rute(async ({ aktor, store }) => {
  if (!punyaIzin(aktor, "pengaturan")) return jsonGalat(403, "AKSES_DITOLAK", "Hanya Admin Presta atau Kepala Sekolah yang bisa membuka pengaturan.");
  const hariIni = waktuSekolah(new Date()).tanggal;
  const [jadwal, libur, petugas, kelas, tahunAjaran, siswa] = await Promise.all([
    store.daftarJadwal(),
    store.daftarLibur(geserTanggal(hariIni, -60), geserTanggal(hariIni, 365)),
    store.daftarPetugas(),
    store.daftarKelas(),
    store.daftarTahunAjaran(),
    store.daftarSiswa({ status: "AKTIF" }),
  ]);
  const jumlah = new Map<string, number>();
  for (const s of siswa) if (s.kelasId) jumlah.set(s.kelasId, (jumlah.get(s.kelasId) ?? 0) + 1);
  return jsonOk({
    jadwal,
    libur,
    petugas,
    kelas: kelas.map((k) => ({ ...k, jumlahSiswa: jumlah.get(k.id) ?? 0 })),
    tahunAjaran,
  });
});

const Jam = z.string().regex(/^\d{2}:\d{2}$/, "Format jam HH:MM.");
const Aksi = z.discriminatedUnion("aksi", [
  z
    .object({
      aksi: z.literal("jadwal"),
      jadwal: z.array(z.object({ hari: z.number().int(), aktif: z.boolean(), masukMulai: Jam, batasMasuk: Jam, pulangMulai: Jam, pulangSelesai: Jam }).strict()).min(1).max(7),
    })
    .strict(),
  z.object({ aksi: z.literal("libur"), tanggal: z.string(), keterangan: z.string().max(100) }).strict(),
  z.object({ aksi: z.literal("hapus-libur"), tanggal: z.string() }).strict(),
  z
    .object({
      aksi: z.literal("petugas"),
      username: z.string().max(80),
      nama: z.string().max(120),
      admin: z.boolean(),
      piket: z.boolean(),
      sekretarisKelasId: z.string().uuid().nullable(),
      aktif: z.boolean(),
    })
    .strict(),
  z.object({ aksi: z.literal("wali"), kelasId: z.string().uuid(), waliUsername: z.string().max(80).nullable() }).strict(),
  z.object({ aksi: z.literal("kelas"), id: z.string().uuid().optional(), nama: z.string().max(40), waliUsername: z.string().max(80).nullable(), aktif: z.boolean() }).strict(),
  z.object({ aksi: z.literal("tahun-ajaran"), id: z.string().uuid().optional(), nama: z.string().min(4).max(50), mulai: z.string(), selesai: z.string(), aktif: z.boolean() }).strict(),
]);

export const POST = rute(async ({ aktor, store, request }) => {
  const body = await bacaJson(request, Aksi);
  switch (body.aksi) {
    case "jadwal":
      return jsonOk(await simpanJadwal(store, aktor, body.jadwal));
    case "libur":
      await simpanLibur(store, aktor, body);
      return jsonOk({ ok: true });
    case "hapus-libur":
      if (!punyaIzin(aktor, "pengaturan")) throw new GalatLayanan(403, "AKSES_DITOLAK", "Hanya Admin Presta atau Kepala Sekolah.");
      await store.hapusLibur(body.tanggal);
      return jsonOk({ ok: true });
    case "petugas":
      await simpanPetugas(store, aktor, body);
      return jsonOk({ ok: true });
    case "wali":
      return jsonOk(await aturWaliKelas(store, aktor, body));
    case "kelas":
      return jsonOk(await simpanKelas(store, aktor, body));
    case "tahun-ajaran": {
      if (!punyaIzin(aktor, "pengaturan")) throw new GalatLayanan(403, "AKSES_DITOLAK", "Hanya Admin Presta atau Kepala Sekolah.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(body.mulai) || !/^\d{4}-\d{2}-\d{2}$/.test(body.selesai) || body.mulai >= body.selesai) {
        throw new GalatLayanan(400, "TANGGAL_TIDAK_VALID", "Tanggal mulai harus sebelum tanggal selesai.");
      }
      return jsonOk(await store.simpanTahunAjaran(body));
    }
  }
}, { mutasi: true });
