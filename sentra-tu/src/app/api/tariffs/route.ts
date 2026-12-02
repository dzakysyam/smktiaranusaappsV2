import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guard } from "@/lib/request";
import { listTariffRules, saveTariffRule } from "@/lib/tariffs";
import { tariffStore } from "@/lib/prisma-tariff-store";
import { DomainError } from "@/lib/workflow";

const schema = z
  .object({
    jenis: z.enum(["PANGKAL", "SPP", "KEGIATAN"]),
    angkatan: z.number().int().min(2015).max(2040),
    tingkat: z.union([z.literal(10), z.literal(11), z.literal(12)]),
    tahunAjaran: z.string().regex(/^\d{4}\/\d{4}$/),
    jurusan: z.enum(["TJKT", "MPLB"]).optional().nullable(),
    nominal: z.number().int().positive().max(2_000_000_000),
    catatan: z.string().max(200).optional().nullable(),
  })
  .strict();

export async function GET(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    const sp = req.nextUrl.searchParams;
    const angkatanRaw = sp.get("angkatan");
    const tingkatRaw = sp.get("tingkat");
    return listTariffRules(tariffStore, user, {
      tahunAjaran: sp.get("tahunAjaran") ?? undefined,
      jenis: sp.get("jenis") ?? undefined,
      angkatan: angkatanRaw ? Number(angkatanRaw) : undefined,
      tingkat: tingkatRaw ? Number(tingkatRaw) : undefined,
    });
  });
}

export async function POST(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      throw new DomainError(400, parsed.error.issues[0]?.message || "Data tarif tidak valid");
    }
    return saveTariffRule(tariffStore, user, parsed.data);
  });
}
