import { NextRequest } from "next/server";
import { z } from "zod";
import { actor, guard } from "@/lib/request";
import { promoteCohort } from "@/lib/students";
import { studentStore } from "@/lib/prisma-student-store";
import { DomainError } from "@/lib/workflow";

const schema = z
  .object({
    angkatan: z.number().int().min(2015).max(2040),
    mode: z.enum(["preview", "commit"]),
  })
  .strict();

export async function POST(req: NextRequest) {
  return guard(req, async () => {
    const user = actor(req);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      throw new DomainError(400, "Data kenaikan kelas tidak valid");
    }
    return promoteCohort(studentStore, user, parsed.data);
  });
}
