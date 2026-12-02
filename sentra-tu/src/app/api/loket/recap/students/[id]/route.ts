import { NextRequest } from "next/server";
import { loadStudentRecapFromDb } from "@/lib/prisma-recap-loader";
import { actor, guard } from "@/lib/request";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return guard(req, async () => loadStudentRecapFromDb(actor(req), (await ctx.params).id));
}
