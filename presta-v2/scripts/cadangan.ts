/**
 * Cadangan harian basis data PRESTA.
 *
 *   npm run tugas:cadangan          # jalankan dari cron tiap malam, misalnya 23:30 WIB
 *
 * Env: DATABASE_URL (wajib), CADANGAN_DIR (bawaan ./cadangan, taruh di luar folder publik web),
 *      CADANGAN_SIMPAN_HARI (bawaan 14). Butuh pg_dump (dan pg_restore untuk pemeriksaan) di PATH.
 * Pulihkan: pg_restore --clean --if-exists -d <basis data> <berkas.dump>
 */
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";
import { argumenPgDump, namaBerkas, pilihUntukDihapus } from "../src/lib/cadangan";

function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diatur.");
  const dir = path.resolve(process.env.CADANGAN_DIR || "cadangan");
  const simpan = Math.max(1, Number(process.env.CADANGAN_SIMPAN_HARI || "14"));
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const now = new Date();
  const akhir = path.join(dir, namaBerkas(now));
  const sementara = `${akhir}.tmp`;
  const { args, env } = argumenPgDump(url, sementara);
  const dump = spawnSync("pg_dump", args, { env: { ...process.env, ...env }, encoding: "utf8", timeout: 30 * 60_000 });
  if (dump.error) throw new Error(`pg_dump tidak bisa dijalankan: ${dump.error.message}`);
  if (dump.status !== 0) {
    try { unlinkSync(sementara); } catch { /* tidak ada */ }
    throw new Error(`pg_dump gagal (${dump.status}): ${(dump.stderr || "").slice(0, 400)}`);
  }
  const cek = spawnSync("pg_restore", ["--list", sementara], { encoding: "utf8", timeout: 5 * 60_000 });
  const terperiksa = !cek.error && cek.status === 0;
  if (!cek.error && cek.status !== 0) {
    unlinkSync(sementara);
    throw new Error("Berkas cadangan rusak (pg_restore --list gagal).");
  }
  chmodSync(sementara, 0o600);
  renameSync(sementara, akhir);
  const daftar = readdirSync(dir).map((nama) => ({ nama, diubah: statSync(path.join(dir, nama)).mtime }));
  const hapus = pilihUntukDihapus(daftar, now, simpan);
  for (const n of hapus) unlinkSync(path.join(dir, n));
  console.log(JSON.stringify({ tugas: "cadangan", berkas: path.basename(akhir), byte: statSync(akhir).size, terperiksa, dihapus: hapus }));
}

try {
  main();
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
