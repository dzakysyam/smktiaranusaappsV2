import { NextRequest } from "next/server";
import { store } from "@/lib/prisma-store";
import { actor, guard } from "@/lib/request";
import { createReport } from "@/lib/workflow";
import { toPublicReport } from "@/lib/public-dto";

export async function GET(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    return (await store.listReports()).map(report => toPublicReport(report, user));
  });
}

export async function POST(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    return toPublicReport(await createReport(store, user), user);
  });
}
