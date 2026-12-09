import { kelasTerlihat } from "@/domain/akses";
import { jsonOk, param, rute } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Pencarian cepat siswa aktif (nama/NIS) untuk pencatatan manual dan pengajuan. Maks 12 hasil. */
export const GET = rute(async ({ aktor, store, request }) => {
  const q = (param(request, "q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return jsonOk([]);
  const cakupan = kelasTerlihat(aktor);
  const [siswa, kelas] = await Promise.all([store.daftarSiswa({ cari: q, status: "AKTIF" }), store.daftarKelas()]);
  const nama = new Map(kelas.map((k) => [k.id, k.nama]));
  return jsonOk(
    siswa
      .filter((s) => cakupan === null || (s.kelasId !== null && cakupan.includes(s.kelasId)))
      .slice(0, 12)
      .map((s) => ({ id: s.id, nama: s.nama, nis: s.nis, kelasId: s.kelasId, kelas: s.kelasId ? (nama.get(s.kelasId) ?? null) : null })),
  );
});
