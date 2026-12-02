import { NextRequest } from "next/server";
import { revokeHeadAssignment } from "@/lib/assignments";
import { guard, masterDataActor } from "@/lib/request";

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return guard(req, async () => {
    const user = masterDataActor(req, "write");
    return revokeHeadAssignment((await ctx.params).id, user.subject);
  });
}
