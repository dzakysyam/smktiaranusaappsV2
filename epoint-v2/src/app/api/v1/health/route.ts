import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", service: "epoint-v2" });
  } catch {
    return NextResponse.json({ status: "degraded", service: "epoint-v2" }, { status: 503 });
  }
}
