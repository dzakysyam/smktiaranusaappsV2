import { z } from "zod";
import { punyaIzin } from "@/domain/akses";
import { jsonGalat, jsonOk, param, rute } from "@/lib/api";
import {
  buatTemplateCsv,
  rencanakanImporKelasCsv,
  rencanakanImporPetugasCsv,
  rencanakanImporSiswaCsv,
  type JenisTemplateCsv,
} from "@/lib/impor/csv-impor";
import { rencanakanImpor } from "@/lib/impor/presta-lama";

export const dynamic = "force-dynamic";

const TEMPLATE_TYPES = new Set<JenisTemplateCsv>(["siswa", "petugas", "kelas"]);
const MAX_IMPORT_BYTES = 4_500_000;

export const GET = rute(async ({ aktor, request }) => {
  if (!punyaIzin(aktor, "siswa.kelola") && !punyaIzin(aktor, "pengaturan")) {
    return jsonGalat(403, "AKSES_DITOLAK", "Peran Anda tidak diizinkan mengunduh template impor.");
  }
  const tpl = (param(request, "template") ?? "").trim() as JenisTemplateCsv;
  if (!TEMPLATE_TYPES.has(tpl)) {
    return jsonGalat(400, "TEMPLATE_TIDAK_VALID", "Jenis template tidak valid.");
  }
  const file = buatTemplateCsv(tpl);
  return new Response(file.content, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${file.filename}"`,
      "cache-control": "no-store",
    },
  });
});

const PayloadSchema = z.discriminatedUnion("jenis", [
  z.object({
    jenis: z.literal("siswa"),
    csvText: z.string().min(1, "Berkas CSV masih kosong.").max(MAX_IMPORT_BYTES),
    terapkan: z.boolean().default(false),
  }),
  z.object({
    jenis: z.literal("petugas"),
    csvText: z.string().min(1, "Berkas CSV masih kosong.").max(MAX_IMPORT_BYTES),
    terapkan: z.boolean().default(false),
  }),
  z.object({
    jenis: z.literal("kelas"),
    csvText: z.string().min(1, "Berkas CSV masih kosong.").max(MAX_IMPORT_BYTES),
    terapkan: z.boolean().default(false),
  }),
  z.object({
    jenis: z.literal("sql-lama"),
    sqlText: z.string().min(1, "Berkas SQL masih kosong.").max(MAX_IMPORT_BYTES),
    terapkan: z.boolean().default(false),
  }),
]);

export const POST = rute(async ({ aktor, store, request }) => {
  const rawText = await request.text();
  if (rawText.length > MAX_IMPORT_BYTES) {
    return jsonGalat(413, "BERKAS_TERLALU_BESAR", "Ukuran berkas melebihi batas 4,5 MB.");
  }
  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawText);
  } catch {
    return jsonGalat(400, "JSON_TIDAK_VALID", "Format payload impor tidak valid.");
  }
  const parsed = PayloadSchema.safeParse(rawJson);
  if (!parsed.success) {
    return jsonGalat(400, "INPUT_TIDAK_VALID", parsed.error.issues[0]?.message || "Data impor tidak valid.");
  }
  const body = parsed.data;
  const bolehSiswa = punyaIzin(aktor, "siswa.kelola");
  const bolehPengaturan = punyaIzin(aktor, "pengaturan");

  if (body.jenis === "siswa") {
    if (!bolehSiswa && !bolehPengaturan) {
      return jsonGalat(403, "AKSES_DITOLAK", "Hanya Admin Presta yang dapat mengimpor data siswa.");
    }
    const rencana = rencanakanImporSiswaCsv(body.csvText);
    const kelasSekarang = await store.daftarKelas();
    const kelasMap = new Map(kelasSekarang.map((k) => [k.nama.toUpperCase(), k.id]));
    const kelasBaruNama = rencana.kelasUnik.filter((nama) => !kelasMap.has(nama.toUpperCase()));

    if (!body.terapkan) {
      return jsonOk({
        mode: "pratinjau",
        ringkasan: {
          jumlahSiswa: rencana.baris.length,
          jumlahKelas: rencana.kelasUnik.length,
          kelasBaru: kelasBaruNama.length,
          peringatan: rencana.peringatan.length,
        },
        sampel: rencana.baris.slice(0, 6).map((b) => ({ nis: b.nis, nama: b.nama, kelas: b.kelasNama ?? "-" })),
        peringatan: rencana.peringatan.slice(0, 20),
      });
    }

    for (const namaKelas of kelasBaruNama) {
      const created = await store.simpanKelas({ nama: namaKelas, waliUsername: null, aktif: true });
      kelasMap.set(created.nama.toUpperCase(), created.id);
    }

    let tersimpan = 0;
    for (const item of rencana.baris) {
      const existing = await store.ambilSiswaNis(item.nis);
      const kelasId = item.kelasNama
        ? (kelasMap.get(item.kelasNama.toUpperCase()) ?? existing?.kelasId ?? null)
        : (existing?.kelasId ?? null);
      await store.simpanSiswa({
        ...(existing ? { id: existing.id } : {}),
        nis: item.nis,
        nama: item.nama,
        jenisKelamin: item.jenisKelamin ?? existing?.jenisKelamin ?? null,
        kelasId,
        status: item.status,
      });
      tersimpan += 1;
    }

    return jsonOk({
      mode: "terapkan",
      ringkasan: {
        tersimpan,
        kelasDibuat: kelasBaruNama.length,
        peringatan: rencana.peringatan.length,
      },
      peringatan: rencana.peringatan.slice(0, 20),
    });
  }

  if (!bolehPengaturan) {
    return jsonGalat(403, "AKSES_DITOLAK", "Hanya Admin Presta yang dapat melakukan impor ini.");
  }

  if (body.jenis === "kelas") {
    const rencana = rencanakanImporKelasCsv(body.csvText);
    const eksisting = await store.daftarKelas();
    const byName = new Map(eksisting.map((k) => [k.nama.toUpperCase(), k]));

    if (!body.terapkan) {
      return jsonOk({
        mode: "pratinjau",
        ringkasan: {
          jumlahKelas: rencana.baris.length,
          peringatan: rencana.peringatan.length,
        },
        sampel: rencana.baris.slice(0, 6).map((b) => ({ nama: b.nama, wali: b.waliUsername ?? "-" })),
        peringatan: rencana.peringatan.slice(0, 20),
      });
    }

    let tersimpan = 0;
    for (const k of rencana.baris) {
      const ada = byName.get(k.nama.toUpperCase());
      await store.simpanKelas({
        ...(ada ? { id: ada.id } : {}),
        nama: k.nama,
        waliUsername: k.waliUsername ?? ada?.waliUsername ?? null,
        aktif: k.aktif,
      });
      tersimpan += 1;
    }
    return jsonOk({
      mode: "terapkan",
      ringkasan: { tersimpan, peringatan: rencana.peringatan.length },
      peringatan: rencana.peringatan.slice(0, 20),
    });
  }

  if (body.jenis === "petugas") {
    const rencana = rencanakanImporPetugasCsv(body.csvText);
    const kelasList = await store.daftarKelas();
    const kelasByName = new Map(kelasList.map((k) => [k.nama.toUpperCase(), k.id]));

    if (!body.terapkan) {
      return jsonOk({
        mode: "pratinjau",
        ringkasan: {
          jumlahPetugas: rencana.baris.length,
          peringatan: rencana.peringatan.length,
        },
        sampel: rencana.baris.slice(0, 6).map((b) => ({ username: b.username, nama: b.nama })),
        peringatan: rencana.peringatan.slice(0, 20),
      });
    }

    let tersimpan = 0;
    for (const p of rencana.baris) {
      const sekreId = p.sekretarisKelasNama ? (kelasByName.get(p.sekretarisKelasNama.toUpperCase()) ?? null) : null;
      await store.simpanPetugas({
        username: p.username,
        nama: p.nama,
        admin: p.admin,
        piket: p.piket,
        sekretarisKelasId: sekreId,
        aktif: p.aktif,
      });
      tersimpan += 1;
    }
    return jsonOk({
      mode: "terapkan",
      ringkasan: { tersimpan, peringatan: rencana.peringatan.length },
      peringatan: rencana.peringatan.slice(0, 20),
    });
  }

  // body.jenis === "sql-lama"
  const rencana = rencanakanImpor(body.sqlText);
  if (!body.terapkan) {
    return jsonOk({
      mode: "pratinjau",
      ringkasan: {
        tahunAjaran: rencana.tahunAjaran.length,
        kelas: rencana.kelas.length,
        siswa: rencana.siswa.length,
        petugas: rencana.petugas.length,
        presensi: rencana.presensi.length,
        libur: rencana.libur.length,
        peringatan: rencana.peringatan.length,
      },
      peringatan: rencana.peringatan.slice(0, 20),
    });
  }

  const tahunEksisting = await store.daftarTahunAjaran();
  for (const t of rencana.tahunAjaran) {
    const ada = tahunEksisting.find((x) => x.nama === t.nama);
    await store.simpanTahunAjaran({
      ...(ada ? { id: ada.id } : {}),
      nama: t.nama,
      mulai: t.mulai,
      selesai: t.selesai,
      aktif: t.aktif,
    });
  }

  const kelasEksisting = await store.daftarKelas();
  const kelasByName = new Map(kelasEksisting.map((k) => [k.nama.toUpperCase(), k]));
  const kelasByLegacy = new Map<number, string>();
  for (const k of rencana.kelas) {
    const ada = kelasByName.get(k.nama.toUpperCase());
    const saved = await store.simpanKelas({
      ...(ada ? { id: ada.id } : {}),
      nama: k.nama,
      waliUsername: k.waliUsername ?? ada?.waliUsername ?? null,
      aktif: true,
    });
    kelasByLegacy.set(k.legacyId, saved.id);
    kelasByName.set(saved.nama.toUpperCase(), saved);
  }

  const siswaByLegacy = new Map<number, { id: string; kelasId: string | null }>();
  for (const s of rencana.siswa) {
    const ada = await store.ambilSiswaNis(s.nis);
    const kelasId = s.kelasLegacyId
      ? (kelasByLegacy.get(s.kelasLegacyId) ?? ada?.kelasId ?? null)
      : (ada?.kelasId ?? null);
    const saved = await store.simpanSiswa({
      ...(ada ? { id: ada.id } : {}),
      nis: s.nis,
      nama: s.nama,
      jenisKelamin: s.jenisKelamin ?? ada?.jenisKelamin ?? null,
      kelasId,
      status: s.status,
    });
    siswaByLegacy.set(s.legacyId, { id: saved.id, kelasId });
  }

  for (const p of rencana.petugas) {
    const sekreKelasId = p.sekretarisKelasLegacyId ? (kelasByLegacy.get(p.sekretarisKelasLegacyId) ?? null) : null;
    await store.simpanPetugas({
      username: p.username,
      nama: p.nama,
      admin: p.admin,
      piket: p.piket,
      sekretarisKelasId: sekreKelasId,
      aktif: true,
    });
  }

  for (const l of rencana.libur) {
    await store.simpanLibur({ tanggal: l.tanggal, keterangan: l.keterangan });
  }

  for (const pr of rencana.presensi) {
    const target = siswaByLegacy.get(pr.siswaLegacyId);
    if (!target) continue;
    await store.aturStatus({
      siswaId: target.id,
      tanggal: pr.tanggal,
      kelasId: target.kelasId,
      status: pr.status,
      sumber: "IMPOR",
      oleh: aktor.username,
      catatan: pr.keterangan ?? "Impor PRESTA lama",
    });
  }

  return jsonOk({
    mode: "terapkan",
    ringkasan: {
      tahunAjaran: rencana.tahunAjaran.length,
      kelas: rencana.kelas.length,
      siswa: rencana.siswa.length,
      petugas: rencana.petugas.length,
      presensi: rencana.presensi.length,
      libur: rencana.libur.length,
      peringatan: rencana.peringatan.length,
    },
    peringatan: rencana.peringatan.slice(0, 20),
  });
}, { mutasi: true });
