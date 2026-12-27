import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok", service: "riasec", timestamp: new Date().toISOString(),
      revision: process.env.VERCEL_GIT_COMMIT_SHA || null,
      storageContract: 'optional-master-status-v1',
    },
    { headers: { "cache-control": "no-store" } },
  );
}
