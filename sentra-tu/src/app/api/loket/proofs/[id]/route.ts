import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { counterStore } from "@/lib/prisma-counter-store";
import { actor, respond } from "@/lib/request";
import { isTuHeadRole } from "@/lib/workflow";

const UPLOAD_DIR = join(process.cwd(), ".uploads", "payment-proofs");

const MIME_BY_EXT: Readonly<Record<string, string>> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  pdf: "application/pdf",
};

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = actor(req);
    if (user.role !== "tu_staff" && !isTuHeadRole(user.role)) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }
    const payment = await counterStore.findPaymentById((await ctx.params).id);
    if (!payment || !payment.buktiPath) {
      return NextResponse.json({ error: "Bukti tidak ditemukan" }, { status: 404 });
    }
    const safeName = basename(payment.buktiPath);
    const bytes = await readFile(join(UPLOAD_DIR, safeName));
    const ext = safeName.split(".").pop()?.toLowerCase() ?? "jpg";
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "content-type": MIME_BY_EXT[ext] ?? "application/octet-stream",
        "content-disposition": `inline; filename="${safeName}"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    return respond(e);
  }
}
