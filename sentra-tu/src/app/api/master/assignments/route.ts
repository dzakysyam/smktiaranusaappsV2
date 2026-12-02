import { NextRequest } from "next/server";
import { z } from "zod";
import { assignHeadAssignment, listStaffAssignments } from "@/lib/assignments";
import { guard, masterDataActor } from "@/lib/request";
import { DomainError } from "@/lib/workflow";

const schema = z.object({
  subjectNip: z.string().regex(/^[0-9]{8,24}$/, "NIP harus 8 sampai 24 digit angka"),
  note: z.string().max(200).optional(),
});

export async function GET(req: NextRequest) {
  return guard(req, async () => {
    masterDataActor(req, "read");
    return listStaffAssignments();
  });
}

export async function POST(req: NextRequest) {
  return guard(req, async () => {
    const user = masterDataActor(req, "write");
    const body = schema.safeParse(await req.json());
    if (!body.success) {
      throw new DomainError(400, body.error.issues[0]?.message || "Data penugasan tidak valid");
    }
    return assignHeadAssignment({
      subjectNip: body.data.subjectNip,
      assignedBy: user.subject,
      note: body.data.note,
    });
  });
}
