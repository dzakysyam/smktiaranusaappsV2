/**
 * Ekspor siswa aktif PRESTA untuk pembuatan akun SSO siswa di Humanis.
 *
 *   npm run ekspor:siswa-humanis -- /srv/rahasia/siswa-presta.csv
 *
 * Berisi data pribadi (NIS, nama, kelas): simpan di luar repo, izin 600, hapus setelah dipakai.
 * Lanjutkan di repo Humanis: SISWA_PRESTA_FILE=... npm run db:seed:siswa (pratinjau dulu).
 */
import { openSync, writeSync, closeSync } from "node:fs";
import path from "node:path";
import { ambilStore } from "../src/lib/store";

async function main() {
  const keluar = process.argv[2];
  if (!keluar) throw new Error("Pakai: npm run ekspor:siswa-humanis -- <jalur-berkas.csv>");
  const abs = path.resolve(keluar);
  if (abs.startsWith(path.resolve(process.cwd(), ".."))) throw new Error("Simpan berkas di luar folder repo.");
  const store = await ambilStore();
  const [siswa, kelas] = await Promise.all([store.daftarSiswa({ status: "AKTIF" }), store.daftarKelas()]);
  const nama = new Map(kelas.map((k) => [k.id, k.nama]));
  const fd = openSync(abs, "wx", 0o600);
  try {
    writeSync(fd, "nis;nama;kelas;status\n");
    for (const s of siswa) writeSync(fd, `${[s.nis, s.nama, nama.get(s.kelasId ?? "") ?? "", s.status].map((x) => x.replace(/[;\r\n]/g, " ")).join(";")}\n`);
  } finally {
    closeSync(fd);
  }
  console.log(JSON.stringify({ diekspor: siswa.length, berkas: "izin 600" }));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
