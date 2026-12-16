import type { JsonWebKey } from "node:crypto";
import { NextResponse } from "next/server";
import { readOidcConfig, verifyRs256TokenWithJwks } from "@/lib/oidc";
import { getDashboardData } from "@/lib/repository";

export const dynamic = "force-dynamic";

type JwksDoc = { keys: Array<JsonWebKey & { kid?: string; alg?: string }> };
let jwksCache: { uri: string; data: JwksDoc; expiresAt: number } | null = null;

async function getJwks(uri: string): Promise<JwksDoc | null> {
  if (jwksCache && jwksCache.uri === uri && jwksCache.expiresAt > Date.now()) {
    return jwksCache.data;
  }
  const res = await fetch(uri, { cache: "no-store", signal: AbortSignal.timeout(4000) });
  if (!res.ok) return null;
  const data = (await res.json()) as JwksDoc;
  jwksCache = { uri, data, expiresAt: Date.now() + 10 * 60 * 1000 };
  return data;
}

/**
 * Ringkasan agregat real-time E-Point untuk Humanis Insight (RS256 service+jwt scope `summary:read`).
 */
export async function GET(request: Request) {
  const oidc = readOidcConfig();
  if (!oidc) {
    return NextResponse.json({ error: "OIDC belum dikonfigurasi" }, { status: 503 });
  }
  const bearer = request.headers.get("authorization");
  if (!bearer?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Token layanan diperlukan" }, { status: 401 });
  }
  const jwks = await getJwks(oidc.jwksUri);
  if (!jwks) {
    return NextResponse.json({ error: "JWKS tidak tersedia" }, { status: 503 });
  }
  const audience = process.env.OIDC_SERVICE_AUDIENCE?.trim() || "smk-tiara-nusa-services";
  const claims = verifyRs256TokenWithJwks(bearer.slice(7).trim(), jwks, {
    issuer: oidc.issuer,
    audience,
  });
  if (!claims) {
    return NextResponse.json({ error: "Token layanan tidak valid" }, { status: 401 });
  }
  const scopes = typeof claims.scope === "string" ? claims.scope.split(/\s+/) : [];
  if (!scopes.includes("summary:read")) {
    return NextResponse.json({ error: "Scope tidak mencukupi" }, { status: 403 });
  }

  try {
    const data = await getDashboardData();
    return NextResponse.json(
      {
        data: {
          kpi: data.kpi,
          breakdown: data.breakdown,
          generatedAt: new Date().toISOString(),
        },
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Gagal membaca ringkasan E-Point" }, { status: 500 });
  }
}
