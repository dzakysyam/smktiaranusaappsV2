import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, galat, tanganiGalat } from "@/lib/api";
import { bacaXlsxMatriks, normHeader, parseCsvBaris, selKeJam, selKeString } from "@/lib/spreadsheet";
import type { JadwalPelajaran } from "@/lib/store/types";

export const dynamic = "force-dynamic";

const HARI_SAH = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;

function normHari(raw: string): string | null {
  const clean = raw.trim().toLowerCase();
  const found = HARI_SAH.find((h) => h.toLowerCase() === clean);
  return found ?? null;
}

function normJam(raw: string): string | null {
  const m = raw.trim().match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

type RawJadwal = {
  barisKe: number;
  kelasNama: string;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  mapelNama: string;
  guruNama: string;
  ruang: string;
};

function petakanHeaderJadwal(cols: string[]) {
  const norm = cols.map(normHeader);
  const cari = (kandidat: string[]) => norm.findIndex((h) => kandidat.includes(h));
  const kelas = cari(["kelas", "nama_kelas", "rombel"]);
  const hari = cari(["hari"]);
  const mulai = cari(["jam_mulai", "mulai", "waktu_mulai"]);
  const selesai = cari(["jam_selesai", "selesai", "waktu_selesai"]);
  const mapel = cari(["mata_pelajaran", "mapel", "pelajaran"]);
  const guru = cari(["guru", "guru_pengampu", "nama_guru"]);
  const ruang = cari(["ruang", "ruangan", "lokasi"]);

  const adalahHeader = kelas >= 0 || hari >= 0 || mapel >= 0;
  if (adalahHeader) {
    return {
      kelas: kelas >= 0 ? kelas : 0,
      hari: hari >= 0 ? hari : 1,
      mulai: mulai >= 0 ? mulai : 2,
      selesai: selesai >= 0 ? selesai : 3,
      mapel: mapel >= 0 ? mapel : 4,
      guru: guru >= 0 ? guru : 5,
      ruang: ruang >= 0 ? ruang : 6,
      adalahHeader: true,
    };
  }
  return { kelas: 0, hari: 1, mulai: 2, selesai: 3, mapel: 4, guru: 5, ruang: 6, adalahHeader: false };
}

export async function POST(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  if (h.aktor.peran !== "GURU" && h.aktor.peran !== "KEPALA_SEKOLAH" && h.aktor.peran !== "ADMIN_IT") {
    return galat(403, "Hanya guru, kepala sekolah, atau admin yang dapat mengimpor jadwal pelajaran.");
  }

  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return galat(400, "File jadwal Excel (.xlsx) atau CSV wajib diunggah.");
    }
    if (file.size === 0) return galat(400, "File jadwal kosong.");
    if (file.size > 10 * 1024 * 1024) return galat(400, "Ukuran file maksimal 10 MB.");

    const namaFile = file.name.toLowerCase();
    const rawRows: RawJadwal[] = [];

    if (namaFile.endsWith(".xlsx")) {
      const buf = await file.arrayBuffer();
      const { rows } = await bacaXlsxMatriks(buf, "Jadwal_Pelajaran");
      if (rows.length > 0) {
        const headerStr = rows[0]!.map((v) => selKeString(v));
        const map = petakanHeaderJadwal(headerStr);
        const start = map.adalahHeader ? 1 : 0;
        for (let i = start; i < rows.length; i++) {
          const r = rows[i]!;
          const strAt = (idx: number) => (idx >= 0 && idx < r.length ? selKeString(r[idx]) : "");
          const jamAt = (idx: number) => (idx >= 0 && idx < r.length ? selKeJam(r[idx]) : "");
          const kelasNama = strAt(map.kelas);
          const hari = strAt(map.hari);
          const jamMulai = jamAt(map.mulai);
          const jamSelesai = jamAt(map.selesai);
          const mapelNama = strAt(map.mapel);
          const guruNama = strAt(map.guru);
          const ruang = strAt(map.ruang);
          if (!kelasNama && !hari && !mapelNama && !jamMulai) continue;
          rawRows.push({ barisKe: i + 1, kelasNama, hari, jamMulai, jamSelesai, mapelNama, guruNama, ruang });
        }
      }
    } else if (namaFile.endsWith(".csv") || file.type.includes("csv") || file.type.startsWith("text/")) {
      const teks = await file.text();
      const rows = parseCsvBaris(teks);
      if (rows.length > 0) {
        const map = petakanHeaderJadwal(rows[0]!);
        const start = map.adalahHeader ? 1 : 0;
        for (let i = start; i < rows.length; i++) {
          const r = rows[i]!;
          const strAt = (idx: number) => (idx >= 0 && idx < r.length ? r[idx]!.trim() : "");
          const kelasNama = strAt(map.kelas);
          const hari = strAt(map.hari);
          const jamMulai = strAt(map.mulai);
          const jamSelesai = strAt(map.selesai);
          const mapelNama = strAt(map.mapel);
          const guruNama = strAt(map.guru);
          const ruang = strAt(map.ruang);
          if (!kelasNama && !hari && !mapelNama && !jamMulai) continue;
          rawRows.push({ barisKe: i + 1, kelasNama, hari, jamMulai, jamSelesai, mapelNama, guruNama, ruang });
        }
      }
    } else {
      return galat(400, "Format file harus Excel (.xlsx) atau CSV (.csv).");
    }

    if (rawRows.length === 0) {
      return galat(400, "Tidak ada baris jadwal pelajaran yang ditemukan di file.");
    }
    if (rawRows.length > 500) {
      return galat(400, "Jumlah baris jadwal maksimal 500 per unggahan.");
    }

    const periodeList = await h.store.daftarPeriode();
    const aktif = periodeList.find((p) => p.aktif) ?? periodeList[0];
    const periodeId = aktif?.id ?? "umum";
    const jadwalLama = await h.store.daftarJadwal(periodeId);
    const kunci = (j: { kelasNama: string; hari: string; jamMulai: string; jamSelesai: string }) =>
      `${j.kelasNama.toLowerCase()}::${j.hari.toLowerCase()}::${j.jamMulai}::${j.jamSelesai}`;
    const lamaByKey = new Map(jadwalLama.map((j) => [kunci(j), j]));

    const now = new Date().toISOString();
    const untukTambah: JadwalPelajaran[] = [];
    const untukUbah: JadwalPelajaran[] = [];

    for (const row of rawRows) {
      const kelasNama = row.kelasNama.trim();
      const hari = normHari(row.hari);
      const jamMulai = normJam(row.jamMulai);
      const jamSelesai = normJam(row.jamSelesai);
      const mapelNama = row.mapelNama.trim();
      const guruNama = row.guruNama.trim() || h.aktor.nama;
      const ruang = row.ruang.trim() || null;

      if (!kelasNama || !hari || !jamMulai || !jamSelesai || !mapelNama) {
        return galat(
          400,
          `Baris ${row.barisKe} belum lengkap (wajib: Kelas, Hari Senin–Sabtu, Jam Mulai/Selesai HH:MM, dan Mata Pelajaran).`,
        );
      }
      if (jamSelesai <= jamMulai) {
        return galat(400, `Baris ${row.barisKe}: jam selesai (${jamSelesai}) harus setelah jam mulai (${jamMulai}).`);
      }

      const key = kunci({ kelasNama, hari, jamMulai, jamSelesai });
      const existing = lamaByKey.get(key);
      if (existing) {
        untukUbah.push({
          ...existing,
          kelasNama,
          hari,
          jamMulai,
          jamSelesai,
          mapelNama,
          guruNama,
          ruang,
          diunggahOleh: h.aktor.nama,
        });
      } else {
        const baru: JadwalPelajaran = {
          id: `jdw_${randomUUID().slice(0, 12)}`,
          periodeId,
          kelasNama,
          hari,
          jamMulai,
          jamSelesai,
          mapelNama,
          guruNama,
          ruang,
          diunggahOleh: h.aktor.nama,
          dibuatPada: now,
        };
        lamaByKey.set(key, baru);
        untukTambah.push(baru);
      }
    }

    const tersimpan = untukTambah.length > 0 ? await h.store.simpanJadwal(untukTambah) : 0;
    let diperbarui = 0;
    for (const u of untukUbah) {
      if (await h.store.ubahJadwal(u)) diperbarui++;
    }

    return NextResponse.json(
      {
        tersimpan,
        diperbarui,
        total: tersimpan + diperbarui,
      },
      { status: 201 },
    );
  } catch (e) {
    return tanganiGalat(e);
  }
}
