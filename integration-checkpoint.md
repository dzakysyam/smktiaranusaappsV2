# Checkpoint Integrasi SENTRA dan Ekosistem Bidang (`smktiaranusaapp`)

Tanggal pembaruan: 30 November 2026
Branch kerja: `feat/sentra-finance-improvement`

## 1. Pekerjaan yang Sudah Diselesaikan dan Terverifikasi

### Terverifikasi Live Terhadap Kedua Aplikasi Berjalan + PostgreSQL 17 Lokal
- **SENTRA (`sentra-tu/`, port `3100`) <-> Humanis Insight (`Humanis-Insight`, port `3000`)**:
  - Skema PostgreSQL terpisah `sentra` pada container PostgreSQL 17 lokal (`port 54322`) dengan 3 migrasi Prisma (`20261126000000_init`, `20261127000000_student_finance`, `20261127120000_payment_correction`), seed sintetis, dan `FORCE ROW LEVEL SECURITY` pada 9 tabel.
  - Login SSO OIDC Authorization Code + PKCE (`S256`) + verifikasi `nonce` (`/api/auth/login`, `/api/auth/callback`) serta logout terkoordinasi dengan CSRF check (`/api/auth/logout`).
  - Pengiriman laporan terversi melalui outbox transaksional (`POST /api/reports`, `POST /api/reports/[id]/submit`, `POST /api/integration/outbox`, serta tombol `Kirim ke Humanis` di `/laporan`) menggunakan RS256 `service+jwt` (`scope: reports:submit`), `idempotency-key` UUID, dan bounded retry dengan exponential backoff + jitter (tanpa retry pada error 4xx).
  - Penerimaan keputusan Kepala Sekolah (`POST /api/integration/decisions`) memverifikasi RS256 JWT melalui cached remote JWKS (`scope: tu:review:write`, `sub === actor`), menolak JSON/JWT rusak dengan `400`/`401` (bukan `500`), menyimpan keputusan resmi di `SENTRA` secara atomik, dan membalas idempoten pada pemulihan timeout.
  - Terverifikasi live dua arah: pengajuan surat & laporan v1, revisi Kepala Sekolah menjadi v2, pengajuan ulang & persetujuan v2, penolakan versi usang (`409`), pemulihan timeout setelah `SENTRA` commit, penolakan role non-TU (`403`), dan SSR halaman `/`, `/laporan`, `/keuangan`.
- **Pengujian `sentra-tu`**: `typecheck`, `lint`, `next build`, dan 57/57 tes (unit, UI SSR, probe `404`, bounded retry, logout CSRF, decision auth, serta integrasi PostgreSQL 17 riil pada 2 run berurutan) seluruhnya lulus.
- **Integrasi awal `tracer-study/`**: ditambahkan endpoint OIDC PKCE (`/api/v1/auth/login`, `/api/v1/auth/callback`), penandatanganan RS256 `service+jwt` pada `/api/v1/reports/push`, `assertSameOrigin` pada logout, flag `secure` cookie di produksi, dan penyembunyian `updateToken` dari respons read-only Kepala Sekolah. `typecheck` dan 7/7 unit test lulus.

### Terverifikasi dengan Mock / Belum Dijalankan Live Lintas Server
- `deliverReport` bounded retry 5xx + jitter dan 4xx fail-fast diverifikasi lewat unit test dengan mock `fetcher` (`sentra-tu/tests/report-delivery.test.ts`).
- `tracer-study/` OIDC login/callback dan push RS256 baru terverifikasi pada `typecheck` dan 7 unit test (belum dijalankan bersama server Humanis dalam uji E2E live).

### Diblokir oleh Konfigurasi Eksternal
- Proyek Supabase Cloud Development/Staging dan IdP sekolah final belum disediakan kredensial/project-nya, sehingga verifikasi database & OIDC berjalan terhadap PostgreSQL 17 lokal dan penyedia OIDC lokal di `Humanis-Insight`.

## 2. Masalah Tersisa dan Item yang Sengaja Dikecualikan dari Commit

- Setelah keputusan `revision` di `SENTRA`, perlu tombol/endpoint pembaruan `summary` laporan v2 sebelum diajukan ulang bila petugas ingin menghitung ulang jumlah surat terbaru.
- Worker latar belakang otomatis untuk flush outbox belum dipasang (saat ini pengiriman dipicu tombol `Kirim ke Humanis` di UI `/laporan`).
- File lokal di luar cakupan checkpoint saat ini (sengaja tidak di-commit pada push ini): `packages/`, `infra/supabase/domain-migrations.sql`, `Humanis Insight.fig`, `eslint.config.mjs` (root), `skills.md`, `skills-lock.json`, `stitch-audit.md`, serta seluruh folder PHP legacy, `.env`, dan dump `*.sql`.

## 3. Variabel Environment Wajib (Tanpa Nilai Rahasia)

Untuk `sentra-tu/`:
- `NODE_ENV`, `APP_ORIGIN` (`http://localhost:3100`)
- `DATABASE_URL` (role `sentra_app`, `?schema=sentra`), `DIRECT_URL` (owner migrasi)
- `SESSION_KEY` (64 karakter hex untuk AES-256-GCM)
- `OIDC_ISSUER` (`http://localhost:3000`), `OIDC_CLIENT_ID` (`sentra-tu`), `OIDC_CLIENT_SECRET` (opsional)
- `OIDC_JWKS_URI` (`http://localhost:3000/api/oidc/jwks`), `OIDC_SERVICE_AUDIENCE` (`smk-tiara-nusa-services`)
- `SERVICE_PRIVATE_KEY_PEM` (kunci privat RSA PKCS8 untuk RS256 `service+jwt`)
- `HUMANIS_REPORT_URL` (`http://localhost:3000/api/v1/integrations/reports`)
- `INTEGRATION_ALLOW_LOCALHOST_HTTP` (`true` hanya untuk pengembangan HTTP lokal)
- `FINANCE_MANUAL_ENTRY_ENABLED` (`false` bawaan; `true` untuk mengaktifkan entri manual lokal)

## 4. Perintah Menjalankan dan Memverifikasi Lokal

1. Pastikan PostgreSQL 17 lokal aktif (`127.0.0.1:54322`) dan migrasi `sentra-tu` terpasang:
   `cd sentra-tu && npx prisma migrate deploy && npx prisma db seed`
2. Verifikasi `sentra-tu`:
   `cd sentra-tu && npm run typecheck && npm run lint && npm test && npm run build`
3. Verifikasi `tracer-study`:
   `cd tracer-study && npm run typecheck && npm test`
4. Uji integrasi live dua aplikasi:
   Jalankan `Humanis-Insight` (`:3000`) dan `sentra-tu` (`:3100`) bersamaan lalu jalankan `node Humanis-Insight/scripts/verify-cross-app-e2e.mjs`.

## 5. Tahap Ditunda (Deferred) dan Tugas Berikutnya

Tahap berikut sengaja **ditunda** sesuai pembaruan scope:
- Hardening keamanan dan rate-limiting menyeluruh lintas semua endpoint
- Migrasi aplikasi legacy (`epoint`, `presta`, `riasec`, `eraport`, `spmb`)
- Audit infrastruktur dan performa penuh
- Redesain UI tambahan
- Deployment produksi

**Tugas berikutnya yang tepat untuk sesi selanjutnya:**
Menghubungkan `Humanis-Insight` dan `sentra-tu` ke proyek Supabase Development terkelola (serta bucket Storage privat untuk bukti keuangan/laporan), lalu memulai tahap hardening keamanan dan audit sebelum migrasi aplikasi legacy secara bertahap menggunakan matriks paritas di `migration/parity-matrix.md`.
