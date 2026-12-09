import { createPrivateKey, createSign, randomUUID } from "node:crypto";
import { bentukAktor, TUGAS_KOSONG } from "@/domain/akses";
import { akhirBulan, waktuSekolah } from "@/domain/waktu";
import { laporan } from "./layanan";
import type { OutboxLaporan, PrestaStore } from "./store/types";

/**
 * Ringkasan presensi bulanan ke Humanis Insight (bidang Kesiswaan), tanpa nama siswa.
 * Polanya sama dengan SENTRA: outbox di database, dikirim ulang dengan backoff eksponensial,
 * idempotency-key per versi, dan Humanis membalas acceptedVersion.
 *
 * Isi: total per status, tingkat kehadiran sekolah dan per kelas, jumlah hari efektif.
 */
export const SUMBER_HUMANIS = "PRESTA";
const SUBJEK_LAYANAN = "presta-v2";

/** Aktor sistem dengan akses baca semua kelas, hanya dipakai untuk menyusun ringkasan. */
const AKTOR_SISTEM = bentukAktor({ sub: "sistem", username: "sistem", nama: "Penjadwal Presta", peran: ["KEPALA_SEKOLAH"] }, TUGAS_KOSONG);

export async function susunRingkasanBulan(store: PrestaStore, periode: string, now = new Date()) {
  const dari = `${periode}-01`;
  const sampai = akhirBulan(dari);
  const l = await laporan(store, AKTOR_SISTEM, { dari, sampai }, now);
  return {
    periode,
    hariEfektif: l.hariEfektif.length,
    total: l.total,
    tingkatKehadiran: l.tingkat,
    rumus: "Hadir / (Hadir + Izin + Sakit + Tanpa Keterangan) x 100%",
    perKelas: l.perKelas.map((k) => ({ kelas: k.nama, ...k.hitungan, tingkatKehadiran: k.tingkat })),
    disusunPada: now.toISOString(),
  };
}

function samaIsi(a: Record<string, unknown>, b: Record<string, unknown>) {
  const tanpaWaktu = (x: Record<string, unknown>) => JSON.stringify({ ...x, disusunPada: undefined });
  return tanpaWaktu(a) === tanpaWaktu(b);
}

/** Masukkan/menaikkan versi ringkasan bulan berjalan dan bulan lalu ke outbox bila isinya berubah. */
export async function antreRingkasan(store: PrestaStore, now = new Date()): Promise<OutboxLaporan[]> {
  const ini = waktuSekolah(now).tanggal.slice(0, 7);
  const [y, m] = ini.split("-").map(Number);
  const lalu = m === 1 ? `${(y ?? 2026) - 1}-12` : `${y}-${String((m ?? 1) - 1).padStart(2, "0")}`;
  const hasil: OutboxLaporan[] = [];
  for (const periode of [lalu, ini]) {
    const payload = await susunRingkasanBulan(store, periode, now);
    const lama = await store.ambilOutbox(periode);
    if (lama && samaIsi(lama.payload, payload)) continue;
    hasil.push(
      await store.simpanOutbox({
        periode,
        versi: (lama?.versi ?? 0) + 1,
        payload,
        status: "MENUNGGU",
        percobaan: 0,
        berikutnya: now.toISOString(),
        galatTerakhir: null,
        terkirimPada: null,
      }),
    );
  }
  return hasil;
}

type Konfig = { url: string; issuer: string; audience: string; privateKeyPem: string };

export function bacaKonfigLaporan(env: Record<string, string | undefined> = process.env): Konfig | null {
  const issuer = env.OIDC_ISSUER?.trim().replace(/\/$/, "");
  const privateKeyPem = env.SERVICE_PRIVATE_KEY_PEM?.trim();
  if (!issuer || !privateKeyPem) return null;
  const url = env.HUMANIS_REPORT_URL?.trim() || `${issuer}/api/v1/integrations/reports`;
  const u = new URL(url);
  const lokal = u.hostname === "localhost" || u.hostname === "127.0.0.1";
  if (u.protocol !== "https:" && !(lokal && env.NODE_ENV !== "production")) return null;
  return { url, issuer, audience: env.OIDC_SERVICE_AUDIENCE?.trim() || "smk-tiara-nusa-services", privateKeyPem };
}

export function tokenLayanan(k: Konfig, now = Date.now()): string {
  const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const iat = Math.floor(now / 1000);
  const head = b64({ alg: "RS256", typ: "service+jwt" });
  const body = b64({ iss: k.issuer, sub: SUBJEK_LAYANAN, aud: k.audience, scope: "reports:submit", jti: randomUUID(), iat, exp: iat + 120 });
  const s = createSign("RSA-SHA256");
  s.update(`${head}.${body}`);
  return `${head}.${body}.${s.sign(createPrivateKey(k.privateKeyPem.replace(/\\n/g, "\n"))).toString("base64url")}`;
}

/** Kirim antrean yang jatuh tempo. Galat 4xx tidak diulang (butuh perbaikan data/konfigurasi). */
export async function kirimAntrean(store: PrestaStore, konfig: Konfig | null = bacaKonfigLaporan(), fetcher: typeof fetch = fetch, now = new Date()) {
  if (!konfig) return { dikirim: 0, gagal: 0, dilewati: true };
  const siap = await store.daftarOutboxSiap(now.toISOString(), 10);
  let dikirim = 0;
  let gagal = 0;
  for (const o of siap) {
    try {
      const res = await fetcher(konfig.url, {
        method: "POST",
        redirect: "error",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${tokenLayanan(konfig, now.getTime())}`,
          "idempotency-key": `${SUBJEK_LAYANAN}:${o.periode}:v${o.versi}`,
        },
        body: JSON.stringify({
          sourceSystem: SUMBER_HUMANIS,
          reportId: `presta-${o.periode}`,
          period: o.periode,
          version: o.versi,
          previousVersion: o.versi > 1 ? o.versi - 1 : null,
          status: "DIAJUKAN",
          summary: o.payload,
          sourceUpdatedAt: now.toISOString(),
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        const permanen = res.status >= 400 && res.status < 500 && res.status !== 429;
        throw Object.assign(new Error(`Humanis menjawab HTTP ${res.status}`), { permanen });
      }
      const terima = (await res.json().catch(() => null)) as { acceptedVersion?: number; data?: { acceptedVersion?: number } } | null;
      const versi = terima?.acceptedVersion ?? terima?.data?.acceptedVersion;
      if (versi !== o.versi) throw Object.assign(new Error("Konfirmasi versi dari Humanis tidak cocok"), { permanen: true });
      await store.simpanOutbox({ ...o, status: "TERKIRIM", terkirimPada: now.toISOString(), galatTerakhir: null });
      dikirim += 1;
    } catch (e) {
      const percobaan = o.percobaan + 1;
      const permanen = Boolean((e as { permanen?: boolean }).permanen) || percobaan >= 8;
      const jeda = Math.min(6 * 60, 2 ** percobaan) * 60_000 + Math.floor(Math.random() * 30_000);
      await store.simpanOutbox({
        ...o,
        status: permanen ? "GAGAL" : "MENUNGGU",
        percobaan,
        berikutnya: new Date(now.getTime() + jeda).toISOString(),
        galatTerakhir: (e instanceof Error ? e.message : "Gagal mengirim").slice(0, 300),
      });
      gagal += 1;
    }
  }
  return { dikirim, gagal, dilewati: false };
}
