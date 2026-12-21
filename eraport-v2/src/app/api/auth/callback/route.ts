import { NextRequest, NextResponse } from "next/server";
import { LABEL_PERAN, peranBolehMasuk, petakanPeranOidc } from "@/domain/akses";
import { cr003Disetujui } from "@/lib/api";
import { halamanDitolak } from "@/lib/halaman-ditolak";
import { readOidcConfig, safeReturnPath, shouldUseSecureCookie, verifyRs256TokenWithJwks, type OidcFlowCookie } from "@/lib/oidc";
import {
  createSessionCookieValue,
  OIDC_FLOW_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  verifySignedPayload,
} from "@/lib/session";

type JwksDoc = { keys: Array<JsonWebKey & { kid?: string; alg?: string }> };
let jwksCache: { uri: string; data: JwksDoc; exp: number } | null = null;
async function ambilJwks(uri: string, segarkan = false): Promise<JwksDoc> {
  if (!segarkan && jwksCache && jwksCache.uri === uri && jwksCache.exp > Date.now()) return jwksCache.data;
  const res = await fetch(uri, { cache: "no-store" });
  if (!res.ok) throw new Error("jwks_error");
  const data = (await res.json()) as JwksDoc;
  jwksCache = { uri, data, exp: Date.now() + 10 * 60 * 1000 };
  return data;
}

function gagal(origin: string, kode: string) {
  const res = NextResponse.redirect(new URL(`/?error=${encodeURIComponent(kode)}`, origin));
  res.cookies.delete(OIDC_FLOW_COOKIE_NAME);
  return res;
}

export async function GET(request: NextRequest) {
  const oidc = readOidcConfig();
  if (!oidc) return NextResponse.redirect(new URL("/?error=oidc_belum_siap", request.nextUrl.origin));

  const idpError = request.nextUrl.searchParams.get("error");
  if (idpError) return gagal(oidc.origin, idpError.slice(0, 60));

  const code = request.nextUrl.searchParams.get("code")?.trim();
  const state = request.nextUrl.searchParams.get("state")?.trim();
  const flow = verifySignedPayload<OidcFlowCookie>(request.cookies.get(OIDC_FLOW_COOKIE_NAME)?.value);
  if (!code || !state || !flow || flow.expires <= Date.now() || flow.state !== state) return gagal(oidc.origin, "sesi_sso_tidak_valid");

  let body: Record<string, unknown>;
  let jwks: JwksDoc;
  try {
    const [tokenRes, j] = await Promise.all([
      fetch(`${oidc.issuer}/api/oidc/token`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: `${oidc.origin}/api/auth/callback`,
          client_id: oidc.clientId,
          code_verifier: flow.verifier,
        }),
        cache: "no-store",
      }),
      ambilJwks(oidc.jwksUri),
    ]);
    if (!tokenRes.ok) return gagal(oidc.origin, "penukaran_token_gagal");
    body = (await tokenRes.json()) as Record<string, unknown>;
    jwks = j;
  } catch {
    return gagal(oidc.origin, "idp_tidak_terjangkau");
  }

  const idToken = typeof body.id_token === "string" ? body.id_token : "";
  if (!idToken) return gagal(oidc.origin, "id_token_kosong");
  const harapan = { issuer: oidc.issuer, audience: oidc.clientId, nonce: flow.nonce };
  let claims = verifyRs256TokenWithJwks(idToken, jwks, harapan);
  if (!claims) {
    try {
      claims = verifyRs256TokenWithJwks(idToken, await ambilJwks(oidc.jwksUri, true), harapan);
    } catch {
      claims = null;
    }
  }
  if (!claims || typeof claims.sub !== "string") return gagal(oidc.origin, "verifikasi_token_gagal");

  const peran = petakanPeranOidc(claims.roles);
  if (!peran) {
    const res = halamanDitolak("eRapor tidak tersedia untuk akun ini", "Akun Humanis Anda tidak memiliki peran yang terhubung ke eRapor.", oidc.issuer);
    res.cookies.delete(OIDC_FLOW_COOKIE_NAME);
    return res;
  }
  if (!peranBolehMasuk(peran, cr003Disetujui())) {
    const res = halamanDitolak(
      `Akses ${LABEL_PERAN[peran]} ke eRapor belum dibuka`,
      `Matriks akses Humanis saat ini memberi modul eRapor untuk Guru, BK, dan Kepala Sekolah. Akses ${LABEL_PERAN[peran]} menunggu persetujuan sekolah (CR-003).`,
      oidc.issuer,
    );
    res.cookies.delete(OIDC_FLOW_COOKIE_NAME);
    return res;
  }

  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  const sesi = createSessionCookieValue({
    sub: claims.sub,
    nama: str(claims.name) ?? "Pengguna Sekolah",
    peran,
    nip: str(claims.nip),
    username: str(claims.preferred_username),
    // studentId dari Humanis = NIS. Satu-satunya kunci penautan siswa.
    nis: peran === "SISWA" ? str(claims.studentId) : undefined,
  });

  let tujuan = safeReturnPath(flow.returnTo, "/dasbor");
  if (tujuan === "/" || tujuan.startsWith("/api/")) tujuan = "/dasbor";
  if (peran === "SISWA" && !["/saya", "/klasemen", "/kalender"].some((p) => tujuan.startsWith(p))) tujuan = "/saya";

  const response = NextResponse.redirect(new URL(tujuan, oidc.origin));
  response.cookies.delete(OIDC_FLOW_COOKIE_NAME);
  response.cookies.set(SESSION_COOKIE_NAME, sesi, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(oidc.origin),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}
