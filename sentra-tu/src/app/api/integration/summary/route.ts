import { NextRequest, NextResponse } from "next/server";
import { jwtVerify, createRemoteJWKSet, type JWTVerifyGetKey } from "jose";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const jwksCache = new Map<string, JWTVerifyGetKey>();

function getRemoteJwks(jwksUri: string): JWTVerifyGetKey {
  let cached = jwksCache.get(jwksUri);
  if (!cached) {
    cached = createRemoteJWKSet(new URL(jwksUri));
    jwksCache.set(jwksUri, cached);
  }
  return cached;
}

/**
 * Ringkasan agregat real-time SENTRA Tata Usaha (surat, laporan, keuangan siswa) untuk Humanis Insight.
 * Diamankan dengan RS256 service+jwt scope `summary:read` tanpa memaparkan data pribadi individu siswa.
 */
export async function GET(req: NextRequest) {
  const issuer = process.env.OIDC_ISSUER?.trim().replace(/\/$/, "");
  const jwks = process.env.OIDC_JWKS_URI?.trim() || (issuer ? `${issuer}/api/oidc/jwks` : "");
  const audience = process.env.OIDC_SERVICE_AUDIENCE?.trim() || "smk-tiara-nusa-services";
  if (!issuer || !jwks) {
    return NextResponse.json({ error: "OIDC layanan belum dikonfigurasi" }, { status: 503 });
  }

  const bearer = req.headers.get("authorization");
  if (!bearer?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Token layanan diperlukan" }, { status: 401 });
  }

  try {
    const verified = await jwtVerify(bearer.slice(7).trim(), getRemoteJwks(jwks), {
      issuer,
      audience,
    });
    const scopeStr = typeof verified.payload.scope === "string" ? verified.payload.scope : "";
    if (!scopeStr.split(/\s+/).includes("summary:read")) {
      return NextResponse.json({ error: "Scope tidak mencukupi" }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "Token layanan tidak valid" }, { status: 401 });
  }

  try {
    const [
      totalLetters,
      verifiedLetters,
      submittedLetters,
      totalReports,
      totalStudents,
      chargeAgg,
      paidAgg,
      pendingPayments,
    ] = await Promise.all([
      prisma.outgoingLetter.count(),
      prisma.outgoingLetter.count({ where: { status: "VERIFIED" } }),
      prisma.outgoingLetter.count({ where: { status: "SUBMITTED" } }),
      prisma.tuReport.count(),
      prisma.student.count({ where: { status: "AKTIF", deletedAt: null } }),
      prisma.studentCharge.aggregate({ _sum: { amount: true }, _count: true }),
      prisma.studentPayment.aggregate({ where: { status: "VERIFIED" }, _sum: { amount: true }, _count: true }),
      prisma.studentPayment.count({ where: { status: "PENDING" } }),
    ]);

    const totalBilled = chargeAgg._sum.amount ?? 0;
    const totalPaid = paidAgg._sum.amount ?? 0;
    const totalArrears = Math.max(0, totalBilled - totalPaid);
    const paidPercent = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 1000) / 10 : 0;

    return NextResponse.json(
      {
        data: {
          totalLetters,
          verifiedLetters,
          submittedLetters,
          totalReports,
          totalStudents,
          totalChargesCount: chargeAgg._count,
          totalBilled,
          totalPaid,
          totalArrears,
          paidPercent,
          pendingPayments,
          generatedAt: new Date().toISOString(),
        },
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Gagal membaca ringkasan SENTRA" }, { status: 500 });
  }
}
