import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { punyaIzin } from "@/domain/akses";
import { aktorDariRequest, galat, tanganiGalat } from "@/lib/api";
import { pecahNamaKelas } from "@/lib/impor/eraport-lama";
import { bacaXlsxMatriks, normHeader, parseCsvBaris, selKeString } from "@/lib/spreadsheet";
import type { SinkronSiswaItem, Siswa } from "@/lib/store/types";

export const dynamic = "force-dynamic";

type RawSiswaBaris = {
  barisKe: number;
  nis: string;
  nisn: string | null;
  nama: string;
  kelas: string;
  jurusan: string;
  statusRaw: string;
};

type StatusPratinjau = "BARU" | "PERBARUI" | "GALAT";

export type BarisPratinjauSiswa = {
  barisKe: number;
  nis: string;
  nisn: string | null;
  nama: string;
  kelas: string;
  jurusan: string;
  status: Siswa["status"];
  aksi: StatusPratinjau;
  kelasBaru: boolean;
  galat: string | null;
};

function normStatusSiswa(raw: string): Siswa["status"] | null {
  const s = raw.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (!s || s === "AKTIF" || s === "ACTIVE") return "AKTIF";
  if (s === "NONAKTIF" || s === "NON_AKTIF" || s === "TIDAK_AKTIF" || s === "INACTIVE" || s === "LULUS" || s === "KELUAR") {
    return "NONAKTIF";
  }
  if (s === "PINDAH" || s === "MUTASI") return "PINDAH";
  return null;
}

function petakanKolomHeader(headerCols: string[]): {
  nis: number;
  nama: number;
  kelas: number;
  jurusan: number;
  status: number;
  nisn: number;
  adalahHeader: boolean;
} {
  const norm = headerCols.map(normHeader);
  const cari = (kandidat: string[]) => norm.findIndex((h) => kandidat.includes(h));
  const nis = cari(["nis", "nomor_induk", "no_induk", "nis_siswa"]);
  const nama = cari(["nama_lengkap", "nama", "nama_siswa", "full_name"]);
  const kelas = cari(["kelas", "nama_kelas", "rombel"]);
  const jurusan = cari(["jurusan", "program", "program_keahlian", "kompetensi_keahlian"]);
  const status = cari(["status", "status_siswa"]);
  const nisn = cari(["nisn"]);

  const adalahHeader = nis >= 0 || nama >= 0;
  if (adalahHeader) {
    return {
      nis: nis >= 0 ? nis : 0,
      nama: nama >= 0 ? nama : 1,
      kelas: kelas >= 0 ? kelas : 2,
      jurusan: jurusan >= 0 ? jurusan : 3,
      status: status >= 0 ? status : 4,
      nisn,
      adalahHeader: true,
    };
  }
  return { nis: 0, nama: 1, kelas: 2, jurusan: 3, status: 4, nisn: -1, adalahHeader: false };
}

function bacaBarisDariMatriks(rows: string[][]): RawSiswaBaris[] {
  if (rows.length === 0) return [];
  const map = petakanKolomHeader(rows[0]!);
  const mulai = map.adalahHeader ? 1 : 0;
  const hasil: RawSiswaBaris[] = [];

  for (let i = mulai; i < rows.length; i++) {
    const cols = rows[i]!;
    const ambil = (idx: number) => (idx >= 0 && idx < cols.length ? cols[idx]!.trim() : "");
    const nis = ambil(map.nis);
    const nama = ambil(map.nama);
    const kelas = ambil(map.kelas).replace(/\s+/g, " ");
    const jurusan = ambil(map.jurusan).replace(/\s+/g, " ");
    const statusRaw = ambil(map.status);
    const nisn = ambil(map.nisn) || null;
    if (!nis && !nama && !kelas && !jurusan && !statusRaw) continue;
    hasil.push({
      barisKe: i + 1,
      nis,
      nisn,
      nama,
      kelas,
      jurusan,
      statusRaw,
    });
  }
  return hasil;
}

export async function POST(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  if (!punyaIzin(h.aktor, "kelas:kelola")) {
    return galat(403, "Anda tidak memiliki izin mengelola atau mengimpor data siswa.");
  }

  try {
    const contentType = req.headers.get("content-type") ?? "";
    let mode: "preview" | "commit" = "preview";
    let defaultKelasId = "";
    let rawBaris: RawSiswaBaris[] = [];

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const modeRaw = String(form.get("mode") ?? "preview").trim().toLowerCase();
      mode = modeRaw === "commit" ? "commit" : "preview";
      defaultKelasId = String(form.get("kelasId") ?? "").trim();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return galat(400, "File Excel (.xlsx) atau CSV wajib diunggah.");
      }
      if (file.size === 0) {
        return galat(400, "File yang diunggah kosong.");
      }
      if (file.size > 10 * 1024 * 1024) {
        return galat(400, "Ukuran file maksimal 10 MB.");
      }

      const namaFile = file.name.toLowerCase();
      if (namaFile.endsWith(".xlsx")) {
        const buf = await file.arrayBuffer();
        const { rows } = await bacaXlsxMatriks(buf, "Data_Siswa");
        const strRows = rows.map((r) => r.map((v) => selKeString(v)));
        rawBaris = bacaBarisDariMatriks(strRows);
      } else if (namaFile.endsWith(".csv") || file.type.includes("csv") || file.type.startsWith("text/")) {
        const teks = await file.text();
        const strRows = parseCsvBaris(teks);
        rawBaris = bacaBarisDariMatriks(strRows);
      } else {
        return galat(400, "Format file harus Excel (.xlsx) atau CSV (.csv).");
      }
    } else {
      const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
      if (!body) return galat(400, "Permintaan harus multipart/form-data atau JSON.");
      const modeRaw = typeof body.mode === "string" ? body.mode.trim().toLowerCase() : "commit";
      mode = modeRaw === "preview" ? "preview" : "commit";
      defaultKelasId = typeof body.kelasId === "string" ? body.kelasId.trim() : "";
      const items = Array.isArray(body.items) ? (body.items as Record<string, unknown>[]) : [];
      rawBaris = items.map((item, idx) => ({
        barisKe: idx + 1,
        nis: typeof item.nis === "string" || typeof item.nis === "number" ? String(item.nis).trim() : "",
        nisn: typeof item.nisn === "string" ? item.nisn.trim() || null : null,
        nama: typeof item.nama === "string" ? item.nama.trim() : "",
        kelas: typeof item.kelas === "string"
          ? item.kelas.trim().replace(/\s+/g, " ")
          : typeof item.namaKelas === "string"
            ? item.namaKelas.trim().replace(/\s+/g, " ")
            : "",
        jurusan: typeof item.jurusan === "string" ? item.jurusan.trim().replace(/\s+/g, " ") : "",
        statusRaw: typeof item.status === "string" ? item.status.trim() : "AKTIF",
      }));
    }

    if (rawBaris.length === 0) {
      return galat(400, "Tidak ada baris data siswa yang ditemukan di file.");
    }
    if (rawBaris.length > 2000) {
      return galat(400, "Maksimal 2.000 baris siswa dalam satu kali impor.");
    }

    const [semuaKelas, semuaSiswa] = await Promise.all([h.store.daftarKelas(), h.store.daftarSiswa()]);
    const kelasById = new Map(semuaKelas.map((k) => [k.id, k]));
    const kelasByNama = new Map(semuaKelas.map((k) => [k.nama.toLowerCase(), k]));
    const siswaByNis = new Map(semuaSiswa.map((s) => [s.nis.toLowerCase(), s]));
    const defaultKelas = defaultKelasId ? kelasById.get(defaultKelasId) ?? null : null;

    const seenNis = new Set<string>();
    const baris: BarisPratinjauSiswa[] = [];
    const galatList: { barisKe: number; nis: string; alasan: string }[] = [];
    const kelasBaruMap = new Map<string, { nama: string; tingkat: string; program: string }>();

    for (const r of rawBaris) {
      const nis = r.nis.trim();
      const nama = r.nama.trim();
      const kelasNama = r.kelas.trim() || defaultKelas?.nama || "";
      const statusNorm = normStatusSiswa(r.statusRaw);
      const existingKelas = kelasNama ? kelasByNama.get(kelasNama.toLowerCase()) : undefined;
      const pecah = kelasNama ? pecahNamaKelas(kelasNama) : { tingkat: "X", program: "" };
      const jurusan = r.jurusan.trim() || existingKelas?.program || pecah.program;

      let alasan: string | null = null;
      if (!nis) alasan = "NIS wajib diisi.";
      else if (nis.length > 40) alasan = "NIS maksimal 40 karakter.";
      else if (seenNis.has(nis.toLowerCase())) alasan = `NIS "${nis}" duplikat dalam file impor.`;
      else if (!nama) alasan = "Nama lengkap siswa wajib diisi.";
      else if (nama.length > 120) alasan = "Nama lengkap maksimal 120 karakter.";
      else if (!kelasNama) alasan = "Kolom Kelas wajib diisi (atau pilih kelas bawaan).";
      else if (!statusNorm) alasan = `Status "${r.statusRaw}" tidak dikenal (gunakan AKTIF, NONAKTIF, atau PINDAH).`;

      if (alasan) {
        galatList.push({ barisKe: r.barisKe, nis: nis || "-", alasan });
        baris.push({
          barisKe: r.barisKe,
          nis,
          nisn: r.nisn,
          nama,
          kelas: kelasNama,
          jurusan,
          status: "AKTIF",
          aksi: "GALAT",
          kelasBaru: false,
          galat: alasan,
        });
        continue;
      }

      seenNis.add(nis.toLowerCase());
      const sudahAda = siswaByNis.has(nis.toLowerCase());
      const butuhKelasBaru = !existingKelas;
      if (butuhKelasBaru && !kelasBaruMap.has(kelasNama.toLowerCase())) {
        kelasBaruMap.set(kelasNama.toLowerCase(), {
          nama: kelasNama,
          tingkat: pecah.tingkat,
          program: r.jurusan.trim() || pecah.program,
        });
      }

      baris.push({
        barisKe: r.barisKe,
        nis,
        nisn: r.nisn,
        nama,
        kelas: existingKelas?.nama ?? kelasNama,
        jurusan,
        status: statusNorm!,
        aksi: sudahAda ? "PERBARUI" : "BARU",
        kelasBaru: butuhKelasBaru,
        galat: null,
      });
    }

    const validBaris = baris.filter((b) => b.aksi !== "GALAT");
    const ringkasan = {
      total: baris.length,
      valid: validBaris.length,
      baru: validBaris.filter((b) => b.aksi === "BARU").length,
      perbarui: validBaris.filter((b) => b.aksi === "PERBARUI").length,
      galat: galatList.length,
      kelasBaru: kelasBaruMap.size,
    };

    if (mode === "preview") {
      return NextResponse.json({
        mode: "preview",
        ringkasan,
        baris: baris.slice(0, 500),
        totalBarisDitampilkan: Math.min(baris.length, 500),
        galat: galatList.slice(0, 100),
      });
    }

    if (validBaris.length === 0) {
      return galat(400, galatList[0]?.alasan ?? "Tidak ada baris siswa yang valid untuk disimpan.");
    }

    // Buat kelas baru lebih dulu agar kolom Jurusan eksplisit dari file selalu terpakai
    let kelasBaruDibuat = 0;
    for (const kInfo of kelasBaruMap.values()) {
      await h.store.simpanKelas({
        nama: kInfo.nama,
        tingkat: kInfo.tingkat,
        program: kInfo.program || "Umum",
      });
      kelasBaruDibuat++;
    }

    const sinkronItems: SinkronSiswaItem[] = validBaris.map((b) => ({
      nis: b.nis,
      nisn: b.nisn,
      nama: b.nama,
      namaKelas: b.kelas,
      status: b.status,
    }));
    const hasil = await h.store.sinkronSiswaMassal(sinkronItems);

    return NextResponse.json(
      {
        mode: "commit",
        ringkasan,
        hasil: {
          ...hasil,
          kelasBaru: hasil.kelasBaru + kelasBaruDibuat,
        },
        galat: galatList.slice(0, 100),
      },
      { status: 201 },
    );
  } catch (e) {
    return tanganiGalat(e);
  }
}
