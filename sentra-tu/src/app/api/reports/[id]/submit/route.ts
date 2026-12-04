import { NextRequest } from "next/server";
import { store } from "@/lib/prisma-store";
import { actor, guard } from "@/lib/request";
import { submitReport } from "@/lib/workflow";
import { toPublicReport } from "@/lib/public-dto";

export async function POST(req: NextRequest, c: { params: Promise<{ id: string }> }) {
  return guard(req, async () => {
    const user = actor(req);
    return toPublicReport(await submitReport(store, user, (await c.params).id), user);
  });
}
