# Aplikasi Bidang SMK Tiara Nusa One

Repositori pengembangan dan pemeliharaan aplikasi unit kerja SMK Tiara Nusa, dengan rencana autentikasi terpusat melalui Humanis Insight.

## Daftar Isi

- [Status Repositori](#status-repositori)
- [SENTRA](#sentra)
- [Memulai](#memulai)
- [Autentikasi](#autentikasi)
- [Pengujian](#pengujian)
- [Dokumentasi](#dokumentasi)
- [Kontribusi](#kontribusi)
- [Rencana Integrasi SSO](#rencana-integrasi-sso)

## Status Repositori

| Aplikasi | Status di branch `main` |
| --- | --- |
| [SENTRA](sentra-tu/) (Tata Usaha) | Dalam pengembangan |
| Epoint, Presta, Riasec, SPMB, Eraport | Belum dimasukkan |

Aplikasi lain ditambahkan bertahap setelah kode, konfigurasi, dan data yang tidak boleh dipublikasikan selesai diperiksa.

Humanis Insight versi PHP tetap menjadi referensi sistem sebelumnya. SSO dan RBAC yang baru dikembangkan di [Humanis Insight 2026-2027](https://github.com/dzakysyam/Humanis-Insight-2026-2027).

## SENTRA

Sistem pendukung administrasi Tata Usaha SMK Tiara Nusa.

**Cakupan saat ini**

- Pengelolaan awal surat keluar
- Laporan Tata Usaha dengan pencatatan versi
- Riwayat aktivitas pengguna
- Rancangan pertukaran laporan dengan Humanis Insight

> [!IMPORTANT]
> SENTRA belum siap digunakan secara operasional. SSO belum diterapkan pada server sekolah dan fitur masih memerlukan pengujian bersama pengguna.

## Memulai

### Prasyarat

- Node.js 20.9 atau lebih baru dan npm
- PostgreSQL
- Identity Provider yang mendukung OpenID Connect (OIDC)

SENTRA belum menyediakan Identity Provider lokal. Halaman yang memerlukan autentikasi hanya dapat diuji penuh setelah penyedia OIDC dikonfigurasi.

### 1. Clone dan instalasi

```powershell
git clone https://github.com/dzakysyam/smktiaranusaappsV2.git
cd smktiaranusaappsV2/sentra-tu
npm ci
```

Jika repositori sudah ada, perbarui dengan `git pull --ff-only origin main`.

### 2. Konfigurasi environment

Siapkan database PostgreSQL khusus pengembangan, lalu buat file `.env` di `sentra-tu/`.

| Variabel | Keterangan |
| --- | --- |
| `DATABASE_URL` | URL koneksi PostgreSQL |
| `SESSION_KEY` | Kunci sesi 32 byte dalam format heksadesimal |
| `APP_ORIGIN` | URL aplikasi, contoh `http://localhost:3100` |
| `OIDC_ISSUER` | URL Identity Provider |
| `OIDC_CLIENT_ID` | Identitas klien SENTRA |
| `OIDC_CLIENT_SECRET` | Client secret, jika digunakan |

Membuat `SESSION_KEY`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Daftarkan redirect URI berikut pada Identity Provider:

```text
http://localhost:3100/api/auth/callback
```

Akses Tata Usaha memerlukan role `tu_staff` atau `tu_verifier` pada data UserInfo.

### 3. Database

```powershell
npm run db:generate
npm run db:migrate
npm run db:seed      # opsional, data awal pengembangan
```

> [!CAUTION]
> Jangan menjalankan `db:seed` pada database produksi sekolah.

### 4. Menjalankan aplikasi

```powershell
npm run dev
```

Akses melalui http://localhost:3100

## Autentikasi

- Halaman utama (`/`) dapat dibuka tanpa login
- `/masuk` tidak memiliki form nama pengguna dan kata sandi. Login hanya melalui `/api/auth/login` dengan Authorization Code + PKCE
- `/api/auth/credentials` mengembalikan `410`
- Hanya sesi hasil callback OIDC yang dapat mengubah foto profil SENTRA
- Halaman surat, laporan, dan keuangan mengarahkan pengguna yang belum masuk ke `/masuk`, dengan tujuan kembali dibatasi ke path internal
- Halaman SENTRA tidak mengirim data maupun kata sandi ke Humanis
- Tombol login mengembalikan `503` sampai `OIDC_ISSUER`, `OIDC_CLIENT_ID`, dan `SESSION_KEY` dikonfigurasi

Referensi alur beranda dan login: [SRIKANDI](https://srikandi.arsip.go.id/beranda).

> [!WARNING]
> Humanis Insight saat ini hanya menyediakan SSO internal dengan cookie miliknya sendiri, **belum menjadi penyedia OIDC untuk SENTRA**. Jangan mengarahkan `OIDC_ISSUER` ke halaman `/masuk` Humanis atau menyalin sesi antar aplikasi.

Penyedia OIDC, domain, redirect URI, dan pemetaan role TU masih menunggu keputusan sekolah serta pengujian lintas aplikasi.

## Pengujian

Jalankan dari `sentra-tu/`.

| Perintah | Fungsi |
| --- | --- |
| `npm run typecheck` | Pemeriksaan TypeScript |
| `npm run lint` | Pemeriksaan ESLint |
| `node --import tsx --test tests/workflow.test.ts` | Pengujian workflow |
| `npm test` | Pengujian lengkap |

> [!CAUTION]
> `npm test` menulis ke database. Gunakan database khusus pengujian yang sudah dimigrasikan, bukan database produksi.

## Dokumentasi

| Dokumen | Keterangan |
| --- | --- |
| [`prd.md`](prd.md) | Kebutuhan produk dan status pengembangan |
| [`migration/inventory.md`](migration/inventory.md) | Inventaris fitur aplikasi lama |
| [`migration/parity.md`](migration/parity.md) | Fitur yang harus dipertahankan saat migrasi |
| [`migration/schema.dbml`](migration/schema.dbml) | Rancangan struktur dan relasi database |

Proposal dan SRS proyek tetap menjadi acuan validasi kebutuhan dan keputusan implementasi.

## Kontribusi

Pengembangan dilakukan di branch terpisah dan digabungkan ke `main` melalui Pull Request.

Sebelum commit:

1. Periksa perubahan dengan `git status -sb`
2. Tambahkan file dengan `git add` menggunakan path spesifik
3. Periksa staging dengan `git diff --cached --name-only`
4. Jalankan lint, typecheck, dan pengujian terkait
5. Periksa whitespace dengan `git diff --cached --check`
6. Commit, push branch, lalu ajukan Pull Request

Hindari `git add .` jika direktori kerja masih berisi source code PHP lama atau file yang belum diperiksa.

File `.env`, kredensial, dump database, data unggahan, `node_modules`, dan hasil build tidak boleh masuk ke repositori.

## Rencana Integrasi SSO

Humanis Insight dikembangkan sebagai pusat Single Sign-On (SSO) dan Role-Based Access Control (RBAC) sekolah. SENTRA dan aplikasi lain akan diintegrasikan bertahap, dan masing-masing tetap memvalidasi sesi serta hak akses penggunanya.

Migrasi akun, perubahan mekanisme login, dan penonaktifan autentikasi lama harus diuji di lingkungan pengembangan sebelum diterapkan ke server sekolah.
