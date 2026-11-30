import { NextResponse } from "next/server";
import { listCategories } from "@/lib/repository";
import { requireApiPermission } from "@/lib/session";

export async function GET() {
  const auth = await requireApiPermission("epoint.read");
  if (!auth.ok) return auth.response;

  const categories = await listCategories();
  return NextResponse.json(categories);
}
