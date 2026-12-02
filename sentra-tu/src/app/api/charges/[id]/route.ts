import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guard } from "@/lib/request";
import { correctPublishedCharge } from "@/lib/tariffs";
import { tariffStore } from "@/lib/prisma-tariff-store";
import { DomainError } from "@/lib/workflow";

const schema = z
  .object({
    nominal: z.number().int().positive().max(2_000_000_000),
    reason: z.string().trim().min(1).max(200),
  })
  .strict();

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return guard(req, async () => {
    const user = actor(req);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      throw new DomainError(400, parsed.error.issues[0]?.message || "Data koreksi tagihan tidak valid");
    }
    return correctPublishedCharge(tariffStore, user, (await ctx.params).id, parsed.data);
  });
}
