import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { aktorDariRequest, tanganiGalat } from "@/lib/api";
import { dataCetakRaporSiswa } from "@/lib/layanan";
import { bangunPdfRaporDraf } from "@/lib/pdf-rapor";

/** Pratinjau JSON atau unduh DRAF PDF rapor. Hanya aktif setelah status rapor kelas TERBIT. */
export async function GET(req: NextRequest) {
  const h = await aktorDariRequest(req);
  if (!h.ok) return h.res;
  const q = req.nextUrl.searchParams;
  const format = (q.get("format") ?? "json").toLowerCase();
  try {
    const data = await dataCetakRaporSiswa(h.store, h.aktor, {
      siswaId: q.get("siswaId") ?? undefined,
      periodeId: q.get("periode") ?? undefined,
    });
    if (format === "pdf") {
      const pdfBytes = bangunPdfRaporDraf(data);
      const safeNis = data.nis.replace(/[^a-zA-Z0-9_-]/g, "") || "siswa";
      const safePeriode = data.periodeId.replace(/[^a-zA-Z0-9_-]/g, "") || "periode";
      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          "content-type": "application/pdf",
          "content-disposition": `attachment; filename="rapor-draf-${safeNis}-${safePeriode}.pdf"`,
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
        },
      });
    }
    return NextResponse.json(data, { headers: { "cache-control": "private, no-store" } });
  } catch (e) {
    return tanganiGalat(e);
  }
}
