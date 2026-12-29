import ExcelJS from "exceljs";
import { z } from "zod";
import { punyaIzin } from "@/domain/akses";
import { buatToken, enkripsiToken, hashToken } from "@/domain/token-qr";
import { waktuSekolah } from "@/domain/waktu";
import { jsonGalat, jsonOk, param, rute } from "@/lib/api";
import { terbitkanKartu } from "@/lib/layanan";
import {
  buatTemplateCsv,
  rencanakanImporKelasCsv,
  rencanakanImporPetugasCsv,
  rencanakanImporSiswaCsv,
  type JenisTemplateCsv,
} from "@/lib/impor/csv-impor";
import { rencanakanImpor } from "@/lib/impor/presta-lama";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TEMPLATE_TYPES = new Set<JenisTemplateCsv>(["siswa", "petugas", "kelas"]);
const MAX_IMPORT_BYTES = 4_500_000;

function cellToText(cellValue: ExcelJS.CellValue): string {
  if (cellValue === null || cellValue === undefined) return "";
  if (typeof cellValue === "string") return cellValue.trim();
  if (typeof cellValue === "number" || typeof cellValue === "boolean") return String(cellValue).trim();
  if (cellValue instanceof Date) return cellValue.toISOString().slice(0, 10);
  if (typeof cellValue === "object") {
    if ("richText" in cellValue && Array.isArray(cellValue.richText)) {
      return cellValue.richText.map((r) => r.text ?? "").join("").trim();
    }
    if ("text" in cellValue) return String((cellValue as { text: unknown }).text ?? "").trim();
    if ("result" in cellValue) return String((cellValue as { result: unknown }).result ?? "").trim();
  }
  return String(cellValue).trim();
}

async function xlsxKeCsv(base64: string, colCount: number, defaultHeader: string, headerHint: string): Promise<string> {
  const wb = new ExcelJS.Workbook();
  const buf = Buffer.from(base64, "base64");
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  if (!ws) return "";
  const lines: string[] = [];
  let firstNonEmpty = true;
  ws.eachRow((row) => {
    const vals = Array.from({ length: colCount }, (_, idx) => cellToText(row.getCell(idx + 1).value).replace(/;/g, ","));
    if (vals.every((v) => !v)) return;
    if (firstNonEmpty) {
      firstNonEmpty = false;
      const firstJoined = vals.join(" ").toLowerCase();
      if (!firstJoined.includes(headerHint)) {
        lines.push(defaultHeader);
      }
    }
    lines.push(vals.join(";"));
  });
  return lines.join("\n");
}

function styleTemplateSheet(ws: ExcelJS.Worksheet, headers: string[], widths: number[], textCols: number[] = []) {
  const hRow = ws.addRow(headers);
  hRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  hRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2547" } };
  hRow.height = 24;
  ws.columns = widths.map((width) => ({ width }));
  for (const colIdx of textCols) {
    ws.getColumn(colIdx).numFmt = "@";
  }
}

export const GET = rute(async ({ aktor, request }) => {
  if (!punyaIzin(aktor, "siswa.kelola") && !punyaIzin(aktor, "pengaturan")) {
    return jsonGalat(403, "AKSES_DITOLAK", "Peran Anda tidak diizinkan mengunduh template impor.");
  }
  const rawTpl = (param(request, "template") ?? "").trim();

  if (rawTpl === "siswa-xlsx") {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Data Siswa");
    styleTemplateSheet(
      ws,
      ["NIS", "Nama Lengkap", "Jenis Kelamin (L/P)", "Kelas", "Status"],
      [22, 34, 22, 18, 18],
      [1],
    );
    ws.addRow(["2627.10.001", "Ahmad Fauzi (Contoh — hapus/ganti)", "L", "X TJKT 1", "AKTIF"]);
    ws.addRow(["2627.10.002", "Siti Rahmawati (Contoh — hapus/ganti)", "P", "X MPLB 1", "AKTIF"]);
    ws.getRow(2).getCell(1).numFmt = "@";
    ws.getRow(3).getCell(1).numFmt = "@";
    const buf = await wb.xlsx.writeBuffer();
    return new Response(new Uint8Array(buf), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": 'attachment; filename="template-impor-siswa-presta.xlsx"',
        "cache-control": "no-store",
      },
    });
  }

  if (rawTpl === "petugas-xlsx") {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Data Petugas");
    styleTemplateSheet(
      ws,
      ["Username Humanis", "Nama Lengkap", "Peran (ADMIN/PIKET/SEKRETARIS/GURU)", "Sekretaris Kelas", "Aktif (YA/TIDAK)"],
      [24, 32, 36, 20, 18],
      [1],
    );
    ws.addRow(["guru.piket", "Budi Santoso, S.Pd (Contoh)", "PIKET", "", "YA"]);
    ws.addRow(["sekre.xtjkt1", "Nadia Putri (Contoh)", "SEKRETARIS", "X TJKT 1", "YA"]);
    const buf = await wb.xlsx.writeBuffer();
    return new Response(new Uint8Array(buf), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": 'attachment; filename="template-impor-petugas-presta.xlsx"',
        "cache-control": "no-store",
      },
    });
  }

  if (rawTpl === "kelas-xlsx") {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Data Kelas");
    styleTemplateSheet(
      ws,
      ["Nama Kelas", "Username Wali Kelas", "Aktif (YA/TIDAK)"],
      [22, 28, 18],
      [1, 2],
    );
    ws.addRow(["X TJKT 1", "wali.xtjkt1", "YA"]);
    ws.addRow(["X MPLB 1", "wali.xmplb1", "YA"]);
    const buf = await wb.xlsx.writeBuffer();
    return new Response(new Uint8Array(buf), {
      status: 200,
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": 'attachment; filename="template-impor-kelas-presta.xlsx"',
        "cache-control": "no-store",
      },
    });
  }

  const tpl = rawTpl as JenisTemplateCsv;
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
    csvText: z.string().max(MAX_IMPORT_BYTES).optional(),
    xlsxBase64: z.string().max(MAX_IMPORT_BYTES).optional(),
    terapkan: z.boolean().default(false),
  }),
  z.object({
    jenis: z.literal("petugas"),
    csvText: z.string().max(MAX_IMPORT_BYTES).optional(),
    xlsxBase64: z.string().max(MAX_IMPORT_BYTES).optional(),
    terapkan: z.boolean().default(false),
  }),
  z.object({
    jenis: z.literal("kelas"),
    csvText: z.string().max(MAX_IMPORT_BYTES).optional(),
    xlsxBase64: z.string().max(MAX_IMPORT_BYTES).optional(),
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
      return jsonGalat(403, "AKSES_DITOLAK", "Hanya Admin Presta atau Kepala Sekolah yang dapat mengimpor data siswa.");
    }
    const rawCsv = body.xlsxBase64
      ? await xlsxKeCsv(body.xlsxBase64, 5, "NIS;Nama Lengkap;Jenis Kelamin (L/P);Kelas;Status", "nis")
      : (body.csvText ?? "");
    if (!rawCsv.trim()) {
      return jsonGalat(400, "BERKAS_KOSONG", "Berkas Excel atau CSV masih kosong.");
    }
    const rencana = rencanakanImporSiswaCsv(rawCsv);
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

    const eksistingSiswa = new Map((await store.daftarSiswa({})).map((s) => [s.nis, s]));
    let tersimpan = 0;
    const savedAktifIds: string[] = [];
    for (let i = 0; i < rencana.baris.length; i += 20) {
      const chunk = rencana.baris.slice(i, i + 20);
      const savedList = await Promise.all(
        chunk.map((item) => {
          const existing = eksistingSiswa.get(item.nis);
          const kelasId = item.kelasNama
            ? (kelasMap.get(item.kelasNama.toUpperCase()) ?? existing?.kelasId ?? null)
            : (existing?.kelasId ?? null);
          return store.simpanSiswa({
            ...(existing ? { id: existing.id } : {}),
            nis: item.nis,
            nama: item.nama,
            jenisKelamin: item.jenisKelamin ?? existing?.jenisKelamin ?? null,
            kelasId,
            status: item.status,
          });
        }),
      );
      for (const saved of savedList) {
        if (saved.status === "AKTIF") savedAktifIds.push(saved.id);
        tersimpan += 1;
      }
    }

    const kartuSudahAda = new Set((await store.kartuAktif(savedAktifIds)).map((k) => k.siswaId));
    const perluKartu = savedAktifIds.filter((sid) => !kartuSudahAda.has(sid));
    const now = new Date();
    const pada = now.toISOString();
    const tgl = waktuSekolah(now).tanggal;
    for (let i = 0; i < perluKartu.length; i += 20) {
      await Promise.all(
        perluKartu.slice(i, i + 20).map(async (sid) => {
          const tok = buatToken();
          await store.terbitkanKartu({ siswaId: sid, tokenHash: hashToken(tok), tokenCipher: enkripsiToken(tok), oleh: aktor.username, pada, alasanGanti: null });
          await store.tambahJejak({ siswaId: sid, tanggal: tgl, aksi: "KARTU_DITERBITKAN", statusSebelum: null, statusSesudah: null, alasan: null, oleh: aktor.username, olehNama: aktor.nama, pada });
        }),
      );
    }

    return jsonOk({
      mode: "terapkan",
      ringkasan: {
        tersimpan,
        kelasDibuat: kelasBaruNama.length,
        kartuQrDiterbitkan: perluKartu.length,
        peringatan: rencana.peringatan.length,
      },
      peringatan: rencana.peringatan.slice(0, 20),
    });
  }

  if (!bolehPengaturan) {
    return jsonGalat(403, "AKSES_DITOLAK", "Hanya Admin Presta atau Kepala Sekolah yang dapat melakukan impor ini.");
  }

  if (body.jenis === "kelas") {
    const rawCsv = body.xlsxBase64
      ? await xlsxKeCsv(body.xlsxBase64, 3, "Nama Kelas;Username Wali Kelas;Aktif (YA/TIDAK)", "kelas")
      : (body.csvText ?? "");
    if (!rawCsv.trim()) {
      return jsonGalat(400, "BERKAS_KOSONG", "Berkas Excel atau CSV masih kosong.");
    }
    const rencana = rencanakanImporKelasCsv(rawCsv);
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
    const rawCsv = body.xlsxBase64
      ? await xlsxKeCsv(body.xlsxBase64, 5, "Username Humanis;Nama Lengkap;Peran (ADMIN/PIKET/SEKRETARIS/GURU);Sekretaris Kelas;Aktif (YA/TIDAK)", "username")
      : (body.csvText ?? "");
    if (!rawCsv.trim()) {
      return jsonGalat(400, "BERKAS_KOSONG", "Berkas Excel atau CSV masih kosong.");
    }
    const rencana = rencanakanImporPetugasCsv(rawCsv);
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
  const aktifSqlIds: string[] = [];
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
    if (saved.status === "AKTIF") aktifSqlIds.push(saved.id);
    siswaByLegacy.set(s.legacyId, { id: saved.id, kelasId });
  }
  const kartuSqlSudahAda = new Set((await store.kartuAktif(aktifSqlIds)).map((k) => k.siswaId));
  let kartuSqlDibuat = 0;
  for (const sid of aktifSqlIds) {
    if (kartuSqlSudahAda.has(sid)) continue;
    await terbitkanKartu(store, aktor, { siswaId: sid });
    kartuSqlDibuat += 1;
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
      kartuQrDiterbitkan: kartuSqlDibuat,
      peringatan: rencana.peringatan.length,
    },
    peringatan: rencana.peringatan.slice(0, 20),
  });
}, { mutasi: true });
