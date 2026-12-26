import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, bacaJson, galat, str, tanganiGalat } from "@/lib/api";
import type { JadwalPelajaran } from "@/lib/store/types";

const HARI_SAH = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;

function normHari(raw: string): string | null {
  const clean = raw.trim().toLowerCase();
  const found = HARI_SAH.find((h) => h.toLowerCase() === clean);
  return found ?? null;
}

function normJam(raw: string): string | null {
  const m = raw.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  try {
    const [periodeList, kelasList, siswaList] = await Promise.all([
      h.store.daftarPeriode(),
      h.store.daftarKelas(),
      h.aktor.siswaId ? h.store.daftarSiswa() : Promise.resolve([]),
    ]);
    const aktif = periodeList.find((p) => p.aktif) ?? periodeList[0] ?? null;
    const semuaJadwal = await h.store.daftarJadwal(aktif?.id ?? "umum");
    const siswaSaya = h.aktor.siswaId ? siswaList.find((s) => s.id === h.aktor.siswaId) ?? null : null;
    const kelasSaya = siswaSaya ? (kelasList.find((k) => k.id === siswaSaya.kelasId)?.nama ?? null) : null;
    const kelasParam = req.nextUrl.searchParams.get("kelas")?.trim() || "";
    const daftarKelasNama = Array.from(
      new Set([
        ...kelasList.map((k) => k.nama),
        ...semuaJadwal.map((j) => j.kelasNama),
      ]),
    ).sort((a, b) => a.localeCompare(b, "id"));

    const filtered = kelasParam
      ? semuaJadwal.filter((j) => j.kelasNama.toLowerCase() === kelasParam.toLowerCase())
      : semuaJadwal;

    const bisaKelola =
      h.aktor.peran === "GURU" || h.aktor.peran === "KEPALA_SEKOLAH" || h.aktor.peran === "ADMIN_IT";

    const isDataUji = Boolean(aktif?.id.startsWith("uji-")) && process.env.NODE_ENV !== "production";

    return NextResponse.json({
      periode: aktif ? { id: aktif.id, label: `${aktif.tahunAjaran} · Semester ${aktif.semester === "GANJIL" ? "Ganjil" : "Genap"}` } : null,
      isDataUji,
      bisaKelola,
      kelasSaya,
      kelasTersedia: daftarKelasNama,
      item: filtered.sort((a, b) => {
        const hi = HARI_SAH.indexOf(a.hari as (typeof HARI_SAH)[number]) - HARI_SAH.indexOf(b.hari as (typeof HARI_SAH)[number]);
        if (hi !== 0) return hi;
        return a.jamMulai.localeCompare(b.jamMulai);
      }),
    });
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function POST(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  if (h.aktor.peran !== "GURU" && h.aktor.peran !== "KEPALA_SEKOLAH" && h.aktor.peran !== "ADMIN_IT") {
    return galat(403, "Hanya guru, kepala sekolah, atau admin yang dapat mengunggah jadwal pelajaran.");
  }
  const b = await bacaJson(req);
  if (!b) return galat(400, "Data jadwal tidak terbaca.");

  const rawItems = Array.isArray(b.items) ? (b.items as Record<string, unknown>[]) : [b];
  if (rawItems.length === 0 || rawItems.length > 200) {
    return galat(400, "Jumlah baris jadwal harus antara 1 sampai 200.");
  }

  try {
    const periodeList = await h.store.daftarPeriode();
    const aktif = periodeList.find((p) => p.aktif) ?? periodeList[0];
    const periodeId = aktif?.id ?? "umum";
    const now = new Date().toISOString();

    const validItems: JadwalPelajaran[] = [];
    for (let i = 0; i < rawItems.length; i++) {
      const row = rawItems[i]!;
      const kelasNama = str(row.kelasNama).trim();
      const hari = normHari(str(row.hari));
      const jamMulai = normJam(str(row.jamMulai));
      const jamSelesai = normJam(str(row.jamSelesai));
      const mapelNama = str(row.mapelNama).trim();
      const guruNama = str(row.guruNama).trim() || h.aktor.nama;
      const ruang = str(row.ruang).trim() || null;

      if (!kelasNama || !hari || !jamMulai || !jamSelesai || !mapelNama) {
        return galat(
          400,
          `Baris ${i + 1} belum lengkap (wajib: kelas, hari Senin–Sabtu, jam mulai/selesai HH:MM, dan mata pelajaran).`,
        );
      }
      if (jamSelesai <= jamMulai) {
        return galat(400, "Baris " + (i + 1) + " harus memiliki jam selesai setelah jam mulai pada hari yang sama.");
      }
      validItems.push({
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
      });
    }

    const tersimpan = await h.store.simpanJadwal(validItems);
    return NextResponse.json({ tersimpan }, { status: 201 });
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function PATCH(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  if (h.aktor.peran !== "GURU" && h.aktor.peran !== "KEPALA_SEKOLAH" && h.aktor.peran !== "ADMIN_IT") {
    return galat(403, "Hanya guru, kepala sekolah, atau admin yang dapat mengubah jadwal pelajaran.");
  }
  const b = await bacaJson(req);
  if (!b) return galat(400, "Data jadwal tidak terbaca.");
  const id = str(b.id).trim();
  const kelasNama = str(b.kelasNama).trim();
  const hari = normHari(str(b.hari));
  const jamMulai = normJam(str(b.jamMulai));
  const jamSelesai = normJam(str(b.jamSelesai));
  const mapelNama = str(b.mapelNama).trim();
  const guruNama = str(b.guruNama).trim() || h.aktor.nama;
  const ruang = str(b.ruang).trim() || null;

  if (!id || !kelasNama || !hari || !jamMulai || !jamSelesai || !mapelNama) {
    return galat(400, "Data jadwal belum lengkap (wajib: id, kelas, hari Senin–Sabtu, jam mulai/selesai HH:MM, dan mata pelajaran).");
  }
  if (jamSelesai <= jamMulai) {
    return galat(400, "Jam selesai harus setelah jam mulai pada hari yang sama.");
  }
  try {
    const ok = await h.store.ubahJadwal({
      id,
      periodeId: "",
      kelasNama,
      hari,
      jamMulai,
      jamSelesai,
      mapelNama,
      guruNama,
      ruang,
      diunggahOleh: h.aktor.nama,
      dibuatPada: new Date().toISOString(),
    });
    if (!ok) return galat(404, "Jadwal tidak ditemukan.");
    return NextResponse.json({ diperbarui: true });
  } catch (e) {
    return tanganiGalat(e);
  }
}

export async function DELETE(req: NextRequest) {
  const h = await aktorDariRequest(req, { ubah: true });
  if (!h.ok) return h.res;
  if (h.aktor.peran !== "GURU" && h.aktor.peran !== "KEPALA_SEKOLAH" && h.aktor.peran !== "ADMIN_IT") {
    return galat(403, "Hanya guru, kepala sekolah, atau admin yang dapat menghapus jadwal pelajaran.");
  }
  const id = req.nextUrl.searchParams.get("id")?.trim();
  if (!id) return galat(400, "ID jadwal wajib diisi.");
  try {
    const ok = await h.store.hapusJadwal(id);
    if (!ok) return galat(404, "Jadwal tidak ditemukan.");
    return NextResponse.json({ terhapus: true });
  } catch (e) {
    return tanganiGalat(e);
  }
}
