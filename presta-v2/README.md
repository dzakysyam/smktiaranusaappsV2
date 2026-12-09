# PRESTA v2 — Presensi QR SMK Tiara Nusa One

Pengganti PRESTA PHP. Next.js 16 + TypeScript + Prisma (PostgreSQL), login lewat SSO Humanis Insight. Spesifikasi lengkap, aturan akses, dan skenario UAT ada di [`docs/SPESIFIKASI-PRESTA.md`](docs/SPESIFIKASI-PRESTA.md).

## Menjalankan di laptop

```bash
cd presta-v2
npm install                       # membuat package-lock.json (belum ada di repo)
cp .env.example .env              # isi DATABASE_URL, SESSION_SECRET, QR_TOKEN_SECRET (masing-masing ≥ 32 karakter acak)
npx prisma migrate dev --name init   # pertama kali: membuat folder migrasi dari schema.prisma
AKUN_SEKOLAH_FILE=/jalur/aman/akun-sekolah.local.json npm run db:seed   # jadwal bawaan + petugas admin/piket
npm run dev                       # http://localhost:3302
```

Humanis harus berjalan di `http://localhost:3000` dengan klien OIDC `presta-app` (sudah ada di seed Humanis). Pemindai kamera butuh `localhost` atau HTTPS.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm test` | 22 uji domain & layanan (data sintetis, tanpa basis data) |
| `npm run typecheck` / `npm run lint` | Pemeriksaan TypeScript & ESLint |
| `npm run impor:presta-lama -- <dump.sql> --uji` | Uji kering impor dari dump MySQL PRESTA lama (hanya hitung). Tanpa `--uji` untuk menulis |
| `npm run tugas:kirim-laporan` | Kirim rekap bulanan ke Humanis (outbox). Jadwalkan lewat cron harian |
| `npm run tugas:finalisasi` | Finalisasi otomatis (hanya jika `PRESTA_FINALISASI_OTOMATIS=1`) |

## Catatan keamanan

- `QR_TOKEN_SECRET` jangan diganti setelah kartu dicetak; semua kartu lama jadi tidak dikenal.
- Dump SQL, `.env`, `*.local.json`, dan folder `impor/` diabaikan git. Jangan pernah commit data siswa asli.
- Foto profil disimpan sebagai WebP 256×256 di basis data dan hanya bisa dibaca pemiliknya.
