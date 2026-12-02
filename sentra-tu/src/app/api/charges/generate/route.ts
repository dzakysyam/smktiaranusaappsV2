import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guard } from "@/lib/request";
import { generateChargesFromTariffs } from "@/lib/tariffs";
import { tariffStore } from "@/lib/prisma-tariff-store";
import { DomainError } from "@/lib/workflow";

const schema = z
  .object({
    jenis: z.enum(["PANGKAL", "SPP", "KEGIATAN"]),
    angkatan: z.number().int().min(2015).max(2040),
    tingkat: z.union([z.literal(10), z.literal(11), z.literal(12)]),
    tahunAjaran: z.string().regex(/^\d{4}\/\d{4}$/),
    startMonth: z.string().regex(/^\d{4}-\d{2}$/).optional(),
    mode: z.enum(["preview", "commit"]),
  })
  .strict();

export async function POST(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      throw new DomainError(400, parsed.error.issues[0]?.message || "Data generate tagihan tidak valid");
    }
    return generateChargesFromTariffs(tariffStore, user, parsed.data);
  });
}
