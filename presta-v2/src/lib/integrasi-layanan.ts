import { createPrivateKey, createPublicKey, createVerify, type KeyObject } from "node:crypto";
import { bentukAktor, TUGAS_KOSONG } from "@/domain/akses";
import { isTanggal, rentangTanggal } from "@/domain/waktu";
import { GalatLayanan, laporan } from "./layanan";
import type { PrestaStore } from "./store/types";

/**
 * API antar-aplikasi (mis. eRapor membaca rekap kehadiran per siswa per semester).
 * Autentikasi sama dengan ekosistem Humanis: JWT RS256 `typ: service+jwt` dengan kunci layanan bersama,
 * iss = OIDC_ISSUER, aud = OIDC_SERVICE_AUDIENCE, scope `attendance:read`, sub harus ada di daftar izin.
 */
export const SCOPE_REKAP = "attendance:read";

type Env = Record<string, string | undefined>;

export type KonfigIntegrasi = { issuer: string; audience: string; kunci: KeyObject; subjekDiizinkan: string[] };

export function bacaKonfigIntegrasi(env: Env = process.env): KonfigIntegrasi | null {
  const issuer = env.OIDC_ISSUER?.trim().replace(/\/$/, "");
  const pub = env.SERVICE_PUBLIC_KEY_PEM?.trim();
  const priv = env.SERVICE_PRIVATE_KEY_PEM?.trim();
  if (!issuer || (!pub && !priv)) return null;
  const kunci = pub ? createPublicKey(pub.replace(/\\n/g, "\n")) : createPublicKey(createPrivateKey(priv!.replace(/\\n/g, "\n")));
  const subjekDiizinkan = (env.PRESTA_LAYANAN_DIIZINKAN || "erapor-v2").split(",").map((s) => s.trim()).filter(Boolean);
  return { issuer, audience: env.OIDC_SERVICE_AUDIENCE?.trim() || "smk-tiara-nusa-services", kunci, subjekDiizinkan };
}

export function verifikasiTokenLayanan(authHeader: string | null, scope: string, k: KonfigIntegrasi | null, nowDetik = Math.floor(Date.now() / 1000)): { sub: string } {
  if (!k) throw new GalatLayanan(503, "INTEGRASI_BELUM_DIATUR", "Integrasi antar-aplikasi belum diatur di server PRESTA.");
  if (!authHeader?.startsWith("Bearer ")) throw new GalatLayanan(401, "TOKEN_WAJIB", "Token layanan wajib.");
  const token = authHeader.slice(7).trim();
  const [h, p, s] = token.split(".");
  const tolak = () => new GalatLayanan(401, "TOKEN_TIDAK_VALID", "Token layanan tidak valid atau kedaluwarsa.");
  if (!h || !p || !s) throw tolak();
  let head: { alg?: string; typ?: string };
  let isi: Record<string, unknown>;
  try {
    head = JSON.parse(Buffer.from(h, "base64url").toString("utf8"));
    isi = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
  } catch {
    throw tolak();
  }
  if (head.alg !== "RS256" || head.typ !== "service+jwt") throw tolak();
  const v = createVerify("RSA-SHA256");
  v.update(`${h}.${p}`);
  if (!v.verify(k.kunci, Buffer.from(s, "base64url"))) throw tolak();
  if (typeof isi.exp !== "number" || isi.exp <= nowDetik) throw tolak();
  if (typeof isi.iat === "number" && isi.iat > nowDetik + 60) throw tolak();
  if (typeof isi.exp === "number" && typeof isi.iat === "number" && isi.exp - isi.iat > 600) throw tolak();
  if (isi.iss !== k.issuer) throw tolak();
  const aud = isi.aud;
  if (!(Array.isArray(aud) ? aud.includes(k.audience) : aud === k.audience)) throw tolak();
  const scopes = typeof isi.scope === "string" ? isi.scope.split(/\s+/) : [];
  if (!scopes.includes(scope)) throw new GalatLayanan(403, "SCOPE_KURANG", "Scope layanan tidak mencukupi.");
  const sub = typeof isi.sub === "string" ? isi.sub : "";
  if (!k.subjekDiizinkan.includes(sub)) throw new GalatLayanan(403, "LAYANAN_TIDAK_DIIZINKAN", "Aplikasi ini tidak diizinkan membaca rekap PRESTA.");
  return { sub };
}

const SISTEM = bentukAktor({ sub: "integrasi", username: "integrasi", nama: "Integrasi layanan", peran: ["GURU"] }, { ...TUGAS_KOSONG, admin: true });

/** Rekap per siswa untuk rentang (maks. 200 hari, cukup satu semester). Hanya angka kehadiran, tanpa jam atau catatan. */
export async function rekapUntukLayanan(store: PrestaStore, f: { dari: string; sampai: string; kelas?: string | null; nis?: readonly string[] }, now = new Date()) {
  if (!isTanggal(f.dari) || !isTanggal(f.sampai) || f.dari > f.sampai) throw new GalatLayanan(400, "RENTANG_TIDAK_VALID", "Rentang tanggal tidak valid.");
  if (rentangTanggal(f.dari, f.sampai).length > 200) throw new GalatLayanan(400, "RENTANG_TERLALU_PANJANG", "Rentang maksimal 200 hari.");
  let kelasId: string | null = null;
  if (f.kelas) {
    const k = (await store.daftarKelas()).find((x) => x.nama.toLowerCase() === f.kelas!.toLowerCase());
    if (!k) throw new GalatLayanan(404, "KELAS_TIDAK_ADA", "Kelas tidak ditemukan.");
    kelasId = k.id;
  }
  const l = await laporan(store, SISTEM, { dari: f.dari, sampai: f.sampai, kelasId }, now);
  const saring = f.nis?.length ? new Set(f.nis) : null;
  return {
    dari: l.dari,
    sampai: l.sampai,
    jumlahHariEfektif: l.hariEfektif.length,
    rumus: "tingkat = hadir / (hadir + izin + sakit + tanpaKeterangan); terlambat termasuk hadir; belum = hari belum difinalisasi",
    siswa: l.perSiswa
      .filter((s) => !saring || saring.has(s.nis))
      .map((s) => ({
        nis: s.nis,
        nama: s.nama,
        kelas: s.kelas,
        hadir: s.hitungan.hadir,
        terlambat: s.hitungan.terlambat,
        izin: s.hitungan.izin,
        sakit: s.hitungan.sakit,
        tanpaKeterangan: s.hitungan.tanpaKeterangan,
        belum: s.hitungan.belum,
        tingkat: s.tingkat,
      })),
  };
}
