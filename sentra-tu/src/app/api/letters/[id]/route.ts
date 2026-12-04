import { NextRequest } from "next/server";
import { store } from "@/lib/prisma-store";
import { actor, guard } from "@/lib/request";
import { DomainError } from "@/lib/workflow";
import { toLetterTimeline, toPublicLetter } from "@/lib/public-dto";

/** Detail surat: hanya data yang dipakai UI. NIP pelaku dan ID audit tetap di server. */
export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  return guard(req, async () => {
    const user = actor(req);
    const { id } = await context.params;
    const letter = await store.getLetter(id);
    if (!letter) throw new DomainError(404, "Surat tidak ditemukan");
    return { letter: toPublicLetter(letter, user), timeline: toLetterTimeline(await store.history(id)) };
  });
}
