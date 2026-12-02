import { NextRequest } from "next/server";
import { loadAllStudentsArrearsFromDb } from "@/lib/prisma-recap-loader";
import { actor, guard } from "@/lib/request";
import type { PembiayaanJenis } from "@/lib/tariffs";

export async function GET(req: NextRequest) {
  return guard(req, async () => {
    const sp = req.nextUrl.searchParams;
    const jenisRaw = sp.get("jenis");
    const angkatanRaw = sp.get("angkatan");
    const tingkatRaw = sp.get("tingkat");
    return loadAllStudentsArrearsFromDb(actor(req), {
      jenis:
        jenisRaw === "PANGKAL" || jenisRaw === "SPP" || jenisRaw === "KEGIATAN"
          ? (jenisRaw as PembiayaanJenis)
          : undefined,
      tahunAjaran: sp.get("tahunAjaran") ?? undefined,
      angkatan: angkatanRaw ? Number(angkatanRaw) : undefined,
      tingkat: tingkatRaw ? Number(tingkatRaw) : undefined,
      jurusan: sp.get("jurusan") ?? undefined,
      rombel: sp.get("rombel") ?? undefined,
      status: sp.get("status") ?? undefined,
    });
  });
}
