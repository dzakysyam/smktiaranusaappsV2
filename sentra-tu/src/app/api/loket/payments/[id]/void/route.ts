import { NextRequest } from "next/server";
import { z } from "zod";
import { voidCounterPayment } from "@/lib/counter-payments";
import { counterStore } from "@/lib/prisma-counter-store";
import { toPublicPayment } from "@/lib/public-dto";
import { actor, guard } from "@/lib/request";
import { DomainError } from "@/lib/workflow";

const schema = z.object({ reason: z.string().trim().min(1).max(200) }).strict();

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return guard(req, async () => {
    const user = actor(req);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      throw new DomainError(400, "Alasan pembatalan wajib diisi");
    }
    return toPublicPayment(await voidCounterPayment(counterStore, user, (await ctx.params).id, parsed.data.reason), user);
  });
}
