import { NextRequest } from "next/server";
import { store } from "@/lib/prisma-store";
import { actor, guard } from "@/lib/request";
import { createLetter } from "@/lib/workflow";
import { toPublicLetter } from "@/lib/public-dto";

export async function GET(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    return (await store.listLetters()).map(letter => toPublicLetter(letter, user));
  });
}

export async function POST(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    return toPublicLetter(await createLetter(store, user, await req.json()), user);
  });
}
