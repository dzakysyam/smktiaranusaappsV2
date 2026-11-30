import { NextRequest, NextResponse } from "next/server";
import { roleFromClaims, safeReturn, seal } from "@/lib/auth";

type CredentialsBody = {
  identifier?: unknown;
  password?: unknown;
  returnTo?: unknown;
};

type HumanisLoginResponse = {
  data?: {
    user?: {
      id?: string;
      identifier?: string;
      displayName?: string;
    };
    roles?: string[];
  };
  error?: {
    code?: string;
    message?: string;
  };
};

function mapHumanisRoles(
  roles: string[],
  user: { identifier?: string; displayName?: string },
): string[] {
  const mapped: string[] = [];
  for (const role of roles) {
    mapped.push(role);
    if (role === "TATA_USAHA") {
      const isVerifier =
        user.identifier === "9000000000000006" ||
        /pemeriksa|verifikator/i.test(user.displayName ?? "");
      mapped.push(isVerifier ? "tu_verifier" : "tu_staff");
    }
  }
  return mapped;
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin) {
    return NextResponse.json(
      { error: "Permintaan berasal dari domain yang tidak diizinkan" },
      { status: 403 },
    );
  }

  const issuer = process.env.OIDC_ISSUER?.trim().replace(/\/+$/, "");
  if (!issuer || !process.env.SESSION_KEY) {
    return NextResponse.json(
      { error: "Layanan identitas Humanis Insight belum dikonfigurasi pada server ini" },
      { status: 503 },
    );
  }

  let body: CredentialsBody;
  try {
    body = (await req.json()) as CredentialsBody;
  } catch {
    return NextResponse.json({ error: "Format permintaan masuk tidak valid" }, { status: 400 });
  }

  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const target = safeReturn(typeof body.returnTo === "string" ? body.returnTo : null);

  if (!identifier || !password) {
    return NextResponse.json(
      { error: "Nama pengguna dan kata sandi wajib diisi" },
      { status: 400 },
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${issuer}/api/v1/auth/login`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: issuer,
      },
      body: JSON.stringify({ identifier, password }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghubungi penyedia identitas Humanis Insight" },
      { status: 503 },
    );
  }

  const payload = (await upstream.json().catch(() => null)) as HumanisLoginResponse | null;

  if (!upstream.ok) {
    const rawMsg = payload?.error?.message?.replace(/\.$/, "") ?? "";
    if (upstream.status === 429) {
      return NextResponse.json(
        { error: rawMsg || "Terlalu banyak percobaan masuk, coba beberapa saat lagi" },
        { status: 429 },
      );
    }
    return NextResponse.json(
      { error: rawMsg || "Nama pengguna atau kata sandi belum sesuai" },
      { status: upstream.status === 400 ? 400 : 401 },
    );
  }

  const user = payload?.data?.user;
  const rawRoles = Array.isArray(payload?.data?.roles) ? payload.data.roles : [];
  if (!user?.id) {
    return NextResponse.json(
      { error: "Respons identitas dari Humanis Insight tidak lengkap" },
      { status: 502 },
    );
  }

  const mappedRoles = mapHumanisRoles(rawRoles, user);
  const role = roleFromClaims({ roles: mappedRoles });
  if (!role) {
    return NextResponse.json(
      {
        error:
          "Akun dikenali Humanis Insight, tetapi peran Anda belum memiliki izin membuka SENTRA Tata Usaha",
      },
      { status: 403 },
    );
  }

  const res = NextResponse.json({
    ok: true,
    role,
    redirectTo: target,
  });

  res.cookies.set(
    "tu_session",
    seal({
      actor: { subject: user.displayName || user.identifier || user.id, role },
      expires: Date.now() + 3_600_000,
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 3600,
      path: "/",
    },
  );

  return res;
}
