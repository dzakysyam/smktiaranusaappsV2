import { NextResponse } from "next/server";

/**
 * Masuk langsung dengan nama pengguna dan kata sandi di website SENTRA dinonaktifkan.
 * Semua akun masuk lewat alur OIDC Humanis (/api/auth/login), supaya sesi selalu bertanda SSO.
 * Rute ini sengaja tetap ada dan menjawab 410 agar klien lama mendapat pesan yang jelas, bukan 404.
 */
export async function POST(_req?: Request) {
  return NextResponse.json(
    { error: "Masuk langsung di website ini sudah dinonaktifkan. Gunakan Masuk lewat SSO Humanis", login: "/api/auth/login" },
    { status: 410, headers: { "cache-control": "no-store" } },
  );
}
