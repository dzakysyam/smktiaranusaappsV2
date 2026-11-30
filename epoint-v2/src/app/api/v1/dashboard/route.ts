import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/repository";
import { requireApiPermission } from "@/lib/session";

export async function GET() {
  const auth = await requireApiPermission("epoint.read");
  if (!auth.ok) return auth.response;

  const data = await getDashboardData();
  return NextResponse.json({
    role: auth.session.role,
    ...data,
  });
}
