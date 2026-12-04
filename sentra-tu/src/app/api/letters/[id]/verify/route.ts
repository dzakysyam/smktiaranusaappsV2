import { NextRequest } from "next/server";
import { store } from "@/lib/prisma-store";
import { actor, guard } from "@/lib/request";
import { verifyLetter } from "@/lib/workflow";
import { toPublicLetter } from "@/lib/public-dto";

export async function POST(req: NextRequest, c: { params: Promise<{ id: string }> }) {
  return guard(req, async () => {
    const user = actor(req);
    return toPublicLetter(await verifyLetter(store, user, (await c.params).id), user);
  });
}
