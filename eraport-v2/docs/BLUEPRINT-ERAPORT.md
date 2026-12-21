# Blueprint Sistem eRapor v2 — SMK Tiara Nusa One

> **Status dokumen:** DRAFT UNTUK REVIEW (belum disahkan sekolah)
> **Tanggal penyusunan:** 20 Desember 2026
> **Cakupan:** Aplikasi eRapor v2 (`smktiaranusaapps/eraport-v2`) dan titik integrasinya dengan Humanis Insight (`Humanis-Insight`)
> **Sifat:** Konsolidasi dari kondisi repository aktif, dokumen perubahan, prompt asli, dan log QA. Tidak mengubah keputusan sekolah yang masih tertunda.

## Legenda Status

Setiap pernyataan dalam dokumen ini ditandai menggunakan salah satu label berikut:

- **Terverifikasi dari implementasi** — terbukti ada pada kode, skema Prisma, konfigurasi, atau log pengujian yang diperiksa langsung.
- **Keputusan resmi** — tertulis sebagai keputusan yang disahkan sekolah (mis. matriks akses modul 20 November 2026).
- **Usulan** — rancangan atau fitur yang diusulkan untuk ditinjau, belum menjadi keputusan resmi maupun kode produksi.
- **Menunggu keputusan sekolah** — bergantung pada persetujuan/kebijakan resmi pihak sekolah sebelum diaktifkan atau dirilis.
- **Belum diuji / belum dapat diverifikasi** — belum memiliki bukti uji live pada lingkungan nyata, PostgreSQL sungguhan, IdP Humanis live, atau audit eksternal.

## Sumber Kebenaran dan Selisih Snapshot

Sumber acuan utama dalam penyusunan blueprint ini:

1. **Repo aktif eRapor v2:** `smktiaranusaapps/eraport-v2` (commit `d3cb463` pada branch `main`) — sumber utama untuk arsitektur, domain, API, skema Prisma, dan UI.
2. **Repo aktif IdP/Portal:** `Humanis-Insight` — sumber utama untuk `MODULE_ACCESS_MATRIX` (`backend/src/domain/identity/module-access-matrix.ts`), registrasi OIDC (`backend/src/infrastructure/oidc/oidc-provider-service.ts`, `backend/prisma/seed.ts`), dan allowlist subjek sinkron foto profil (`backend/src/domain/reporting/field-compliance.ts`).
3. **Referensi historis PHP lama:** `smktiaranusaapps/eraport.smktiaranusa.sch.id` — acuan alur terdahulu dan sumber impor satu kali (bukan target pengembangan).
4. **Dokumen pembanding:** `LAPORAN.md` (19 Des 2026), `smktiaranusaapps/eraport-v2/README.md`, `smktiaranusaapps/eraport-v2/docs/CR-003-akses-eraport.md`, `assets/prompt-asli/01-master-prompt-pembangunan-erapor.md`, `assets/prompt-asli/02-master-prompt-erapor-ruang-lingkup.md`, `assets/README.md`, `assets/komponen-referensi/BELUM-DITERIMA.md`, `smktiaranusaapps/migration/*`, `Humanis-Insight/rbac-matrix.md`, `Humanis-Insight/integration-checkpoint.md`, serta log `QA/log/*`.

**Selisih dengan folder snapshot non-git (tidak dipakai sebagai sumber utama):**

- `smktiaranusaappsV2/eraport-v2/` (snapshot paket 19 Des 2026) tertinggal dibanding repo aktif `smktiaranusaapps/eraport-v2/` pada file `src/lib/oidc.ts`, `src/app/api/auth/logout/route.ts`, `tests/sso-api.test.ts`, serta tidak memuat `package-lock.json` dan rute `tindak-lanjut/[id]`.
- `Humanis-Insight-2026-2027/` (snapshot commit `88fefff`) belum memuat entri `'eraport-v2': 'ERAPORT'` di `backend/src/domain/reporting/field-compliance.ts`, sedangkan repo aktif `Humanis-Insight/` sudah memuatnya pada baris 280.

---

## 1. Ringkasan Produk dan Tujuan

- **Status bagian:** **Terverifikasi dari implementasi** (arah produk dan batasan scope) | **Menunggu keputusan sekolah** (pengesahan akhir fitur dan peran)

### Tujuan

eRapor v2 SMK Tiara Nusa One adalah aplikasi manajemen nilai, kesiapan dan penerbitan rapor, pemantauan siswa di bawah KKM/KKTP, pencatatan ketidakhadiran pada ujian, tindak lanjut akademik beraudit, klasemen akademik, dan kalender akademik berbasis web (Next.js + PostgreSQL) yang terhubung ke SSO Humanis Insight. Aplikasi ini dirancang untuk menggantikan eRapor PHP lama (`eraport.smktiaranusa.sch.id`).

### Pengguna Utama

| Pengguna | Sumber Peran | Status Akses Saat Ini |
|---|---|---|
| Guru mata pelajaran | Role IdP `GURU` | **Keputusan resmi** (aktif di matriks Humanis 20 Nov 2026) |
| Wali kelas | Role IdP `GURU` + penugasan di tabel `wali_kelas` eRapor | **Terverifikasi dari implementasi** (bukan role IdP tersendiri) |
| Guru Bimbingan & Konseling (BK) | Role IdP `BK` | **Keputusan resmi** (aktif di matriks Humanis 20 Nov 2026; cakupan detail menunggu konfirmasi sekolah) |
| Admin / Operator eRapor | Role IdP `ADMIN` | **Menunggu keputusan sekolah** (CR-003) |
| Kepala Sekolah | Role IdP `KEPALA_SEKOLAH` (alias `PRINCIPAL`) | **Aktif untuk monitoring** (CR-003 parsial, 20 Des 2026) |
| Siswa | Role IdP `SISWA` (tertaut via `studentId` / NIS) | **Menunggu keputusan sekolah** (CR-003) |

### Masalah pada eRapor PHP Lama yang Ditangani

Berdasarkan `LAPORAN.md`, `smktiaranusaapps/migration/inventory.md`, dan `src/lib/impor/eraport-lama.ts`:

1. Autentikasi masih terpisah (username/password lokal di tabel `users`) dan bukan SSO Humanis.
2. Satu angka global `sekolah.kkm_kktp` dipakai untuk semua mata pelajaran tanpa pembedaan per mapel dan periode.
3. Nilai `0.00` digunakan sebagai penanda "belum diisi", sehingga bercampur dengan nilai nol sesungguhnya.
4. Terdapat dua rumus peringkat berbeda (jumlah nilai vs rata-rata) yang sama-sama memperlakukan nilai kosong sebagai `0`.
5. Tidak tersedia pencatatan khusus siswa yang tidak mengikuti ujian, tindak lanjut akademik beraudit, maupun kalender akademik resmi.
6. Nilai pada tabel MySQL lama tidak memiliki kolom periode sehingga tercampur tanpa riwayat perubahan.

### Batasan Ruang Lingkup

- **Di dalam lingkup:** nilai akademik, kesiapan/alur status rapor, pemantauan nilai di bawah KKM/KKTP, catatan ketidakhadiran khusus ujian, tindak lanjut akademik dengan riwayat audit, klasemen akademik (draf `BELUM RESMI`), kalender akademik, serta kebutuhan pelaporan/feedback yang relevan.
- **Di luar lingkup (ditegaskan tidak dibangun di eRapor):** presensi harian/umum, modul guru piket, dan modul sekretaris siswa (seluruhnya berada di aplikasi PRESTA).

---

## 2. Ruang Lingkup dan Fase

| Fitur | Status di kode | Status keputusan | Fase | Catatan |
|---|---|---|---|---|
| Landing page editorial publik (`GlazeLanding`) | **Terverifikasi dari implementasi** (`src/app/page.tsx`, `src/components/ui/glaze-motion-landing.tsx`) | **Usulan** (lisensi 21st.dev perlu dicek) | Fase 1 | Tanpa data siswa; CTA menuju `/api/auth/login`. Aset CDN/video/font luar sudah diganti kanvas & shape lokal. |
| Autentikasi SSO Humanis (OIDC PKCE S256) | **Terverifikasi dari implementasi** (`src/app/api/auth/*`, `src/lib/oidc.ts`) | **Keputusan resmi** (client `eraport-app`) | Fase 1 | Tanpa form password kedua. **Belum diuji / belum dapat diverifikasi** end-to-end ke IdP Humanis live. |
| Dasbor akademik per peran | **Terverifikasi dari implementasi** (`/dasbor`, `GET /api/v1/ringkasan`) | **Keputusan resmi** (`GURU`/`BK`) / **Menunggu keputusan sekolah** (CR-003) | Fase 1 | Data bersumber dari store yang sama dengan halaman detail. |
| Input nilai draf/final + riwayat perubahan | **Terverifikasi dari implementasi** (`/nilai`, `GET/POST /api/v1/nilai`, `RiwayatNilai`) | **Terverifikasi dari implementasi** (1 nilai akhir) | Fase 1 | Maks 80 entri per simpan; nilai terkunci saat rapor diajukan/disetujui/terbit. |
| Deteksi nilai di bawah KKM/KKTP | **Terverifikasi dari implementasi** (`/bawah-ambang`, `GET /api/v1/bawah-ambang`) | **Menunggu keputusan sekolah** (daftar ambang resmi) | Fase 1 | Memakai satu fungsi `hitungBawahAmbang` bersama dasbor; hanya nilai `FINAL` dengan ambang resmi yang dihitung. |
| Pengaturan ambang KKM/KKTP per mapel & periode | **Terverifikasi dari implementasi** (`/pengaturan/ambang`, `GET/POST /api/v1/ambang`) | **Menunggu keputusan sekolah** (CR-003 Admin & istilah KKM vs KKTP) | Fase 1 | Wajib menyebut istilah `KKM`/`KKTP` dan dasar penetapan (`sumber`). |
| Catatan tidak mengikuti ujian | **Terverifikasi dari implementasi** (`/ujian`, `GET/POST /api/v1/ujian`) | **Terverifikasi dari implementasi** | Fase 1 | Khusus ujian, bukan presensi umum. Nilai kosong tidak pernah otomatis menjadi tidak ikut ujian. |
| Tindak lanjut akademik + riwayat audit | **Terverifikasi dari implementasi** (`/tindak-lanjut`, `/tindak-lanjut/[id]`, `GET/POST/PATCH /api/v1/tindak-lanjut*`) | **Menunggu keputusan sekolah** (cakupan BK) | Fase 1 | Tanpa pengiriman pesan otomatis ke siswa/orang tua/layanan eksternal. |
| Alur pengajuan, revisi, persetujuan, & penerbitan rapor | **Terverifikasi dari implementasi** (`/rapor`, `GET/POST /api/v1/rapor`, `FeedbackRapor`) | **Menunggu keputusan sekolah** (CR-003 & SOP rapor) | Fase 1 | Transisi `MINTA_REVISI`/`SETUJUI` membutuhkan `KEPALA_SEKOLAH` (belum dibuka). |
| Rapor saya (tampilan siswa) | **Terverifikasi dari implementasi** (`/saya`, `GET /api/v1/saya`) | **Menunggu keputusan sekolah** (CR-003 Siswa) | Fase 1 | Menampilkan hanya data milik siswa sendiri pada periode berstatus `TERBIT`. |
| Klasemen akademik real-time (`LeaderboardCard`) | **Terverifikasi dari implementasi** (`/klasemen`, `GET /api/v1/klasemen`, ETag 304) | **Menunggu keputusan sekolah** (rumus resmi, mapel wajib, visibilitas top-3 siswa) | Fase 1 | Berlabel `BELUM RESMI`. Polling 15 detik selama tab terbuka. Avatar inisial tanpa foto stok. |
| Kalender akademik (`id-ID`, `Asia/Jakarta`) | **Terverifikasi dari implementasi** (`/kalender`, `GET /api/v1/kalender`) | **Menunggu keputusan sekolah** (sumber agenda resmi) | Fase 1 | Awal minggu Senin, tanpa catatan pribadi. Pengganti native dari `tear-off-calendar.tsx` yang belum diterima. |
| Profil akun, kartu lanyard 3D, & sinkron foto Humanis | **Terverifikasi dari implementasi** (`src/components/profile-menu.tsx`, `GET/PUT/DELETE /api/v1/profil/foto`, `sync-photo-humanis.ts`) | **Terverifikasi dari implementasi** (`'eraport-v2'` terdaftar di Humanis aktif) | Fase 1 | **Belum diuji / belum dapat diverifikasi** sinkronisasi live dengan server Humanis. |
| Impor satu kali dump MySQL eRapor lama | **Terverifikasi dari implementasi** (`scripts/impor-eraport-lama.ts`, `src/lib/impor/eraport-lama.ts`) | **Menunggu keputusan sekolah** (validasi NIP/username & mapel wajib) | Fase 1 (Cutover) | Mode pratinjau (`--uji`) & aktifkan (`--aktifkan`). **Belum diuji / belum dapat diverifikasi** ke PostgreSQL sungguhan. |
| Migrasi SQL awal PostgreSQL (`prisma/migrations/`) | **Tidak ada file SQL** (hanya `migration_lock.toml`) | **Usulan** (blocker teknis) | Fase 1 (Blocker) | Wajib dibuat & diuji sebelum `npm run db:migrate` dapat dijalankan. |
| **Cetak / unduh PDF rapor resmi** | **Belum ada di kode** (`rapor.tsx` & `saya.tsx`) | **Menunggu keputusan sekolah** | Fase 2 / Perlu diputuskan | Tercantum di `migration/parity-matrix.md` & `02-master-prompt`, belum ada di `eraport-v2`. |
| **Tanda tangan digital / upload TTD & bucket `eraport-signatures`** | **Belum ada di kode** | **Menunggu keputusan sekolah** | Fase 2 / Perlu diputuskan | Tercantum di `Humanis-Insight/integration-checkpoint.md` & `migration/parity-matrix.md`. |
| **Rincian komponen asesmen / penilaian** | **Belum ada di kode** (hanya 1 `nilaiAkhir` per mapel/siswa/periode) | **Menunggu keputusan sekolah** | Fase 2 / Perlu diputuskan | Disebut di `02-master-prompt`, tetapi tabel lama & `schema.prisma` hanya menyimpan `nilaiAkhir`. |
| **Integrasi pengiriman ringkasan laporan/feedback ke portal Humanis Insight** | **Belum ada di kode** (`FeedbackRapor` dan `FeedbackUtas` masih lokal eRapor) | **Menunggu keputusan sekolah** | Fase 2 / Perlu diputuskan | Belum ada adapter outbox/webhook laporan seperti layanan bidang lain di ekosistem. |
| **Feedback dua arah Guru/Wali <-> Kepala Sekolah** | **Terverifikasi dari implementasi** (`/feedback`, `GET/POST /api/v1/feedback`, `PATCH /api/v1/feedback/[id]`) | **Menunggu keputusan sekolah** (CR-003 untuk `KEPALA_SEKOLAH`) | Fase 1 (Lokal) | Utas, balasan, status (`BARU`, `DIBALAS`, `PERLU_TINDAK_LANJUT`, `SELESAI`), dan riwayat audit. Tanpa kanal luar/orang tua. |
| **Notifikasi event-driven saat dashboard dibuka** | **Terverifikasi dari implementasi** (`/notifikasi`, `NotifikasiBell`, `GET/POST /api/v1/notifikasi`) | **Terverifikasi dari implementasi** | Fase 1 (Lokal) | `eventKey` unik; dibuat hanya saat kejadian nyata, bukan saat reload dashboard. |
| **Pembaruan realtime polling ETag/304 + fallback** | **Terverifikasi dari implementasi** (`use-api.ts`, `StatusPembaruan`) | **Terverifikasi dari implementasi** | Fase 1 (Lokal) | Jeda eksplisit 15 detik saat tab aktif (berhenti saat tab tersembunyi), menampilkan waktu pemeriksaan terakhir dan banner fallback saat gagal sinkron. |
| **Leger nilai kelas & pratinjau/unduh PDF draf** | **Terverifikasi dari implementasi** (`/leger`, `GET /api/v1/leger`, `GET /api/v1/rapor/cetak`, `src/lib/pdf-rapor.ts`) | **Menunggu keputusan sekolah** (format resmi, kop, cap, TTD) | Fase 1 (Draf) | Hanya aktif setelah status rapor kelas `TERBIT`; berlabel `DRAF PRATINJAU (BELUM RESMI)` tanpa kop/cap/TTD palsu. Tidak menyalin fitur SD (P5, Dapodik, presensi). |

---

## 3. Role dan Hak Akses

### Matriks Resmi Humanis Saat Ini

Berdasarkan `Humanis-Insight/backend/src/domain/identity/module-access-matrix.ts` (baris 1-29):

- **Keputusan resmi (disahkan 20 November 2026):** modul `ERAPORT` saat ini **HANYA** diberikan kepada peran `GURU` dan `BK`.
- Komentar kode menegaskan: *"Eraport sengaja tidak ada pada Kepala Sekolah dan Admin. Jangan menambahkan Eraport ke sana tanpa persetujuan sekolah."*
- `SISWA` saat ini hanya memiliki akses ke modul `PRESTA` (CR-002).
- `TATA_USAHA` tidak memiliki akses ke `ERAPORT`.

### Status CR-003 (Perluasan Akses)

- **Disetujui parsial (20 Des 2026):** `KEPALA_SEKOLAH` telah dibuka untuk monitoring `ERAPORT` di `Humanis-Insight` dan `eraport-v2`. `ADMIN` dan `SISWA` masih berstatus menunggu persetujuan sekolah.
- Di kode `eraport-v2`, `PERAN_MATRIKS_HUMANIS` memuat `["GURU", "BK", "KEPALA_SEKOLAH"]`, sedangkan `PERAN_MENUNGGU_CR003` memuat `["ADMIN", "SISWA"]` yang ditutup oleh `peranBolehMasuk()` (`src/domain/akses.ts`) dan `ERAPORT_CR003_DISETUJUI` (`src/lib/api.ts`). Login `ADMIN` dan `SISWA` melalui `/api/auth/callback` tetap ditolak `403` dengan penjelasan CR-003.

### Pengenalan Peran Wali Kelas & Penautan Akun

- **Terverifikasi dari implementasi (`src/domain/akses.ts:10-12`, `src/lib/layanan.ts:134-155`):**
  - "Wali kelas" **bukan** role Humanis. Wali kelas dikenali dari akun ber-role `GURU` yang `guruId`-nya tercantum pada tabel `wali_kelas` untuk periode aktif.
  - Penautan akun `GURU`/`BK` ke entitas `Guru` eRapor dilakukan menggunakan `nip` atau `username` (`preferred_username`) dari klaim IdP Humanis.
  - Penautan akun `SISWA` ke entitas `Siswa` eRapor dilakukan **hanya** melalui klaim `studentId` (NIS). Tidak pernah dicocokkan lewat nama.
  - Bila satu akun Humanis memiliki banyak role, `petakanPeranOidc()` (`src/domain/akses.ts:39-48`) memilih prioritas tertinggi: `KEPALA_SEKOLAH` (`PRINCIPAL`) > `ADMIN` > `GURU` > `BK` > `SISWA`.

### Matriks Izin Berdasarkan Rute API dan Cakupan Data

Setiap rute API memanggil `aktorDariRequest()` (`src/lib/api.ts:22-37`) lalu `wajibIzin()` di `src/lib/layanan.ts`. Penyembunyian menu di UI bukan satu-satunya pengaman.

| Peran | Status Masuk | Rute API yang Diizinkan | Izin Domain (`src/domain/akses.ts`) | Cakupan Data (`cakupanAktor`) |
|---|---|---|---|---|
| `GURU` (pengampu) | **Keputusan resmi** (aktif) | `/sesi`, `/ringkasan`, `/nilai` (GET/POST), `/bawah-ambang`, `/ujian` (GET/POST), `/tindak-lanjut` (GET/POST), `/tindak-lanjut/[id]` (GET/PATCH), `/feedback` (GET/POST/PATCH), `/notifikasi` (GET/POST), `/kalender`, `/profil`, `/profil/foto` | `dasbor`, `kelengkapan:lihat`, `bawah_ambang:lihat`, `ujian:lihat`, `ujian:catat` (bila mengajar), `tindak_lanjut:lihat`, `tindak_lanjut:buat` (bila mengajar), `nilai:input` (bila mengajar), `feedback:lihat`, `feedback:kirim`, `notifikasi:lihat`, `kalender:lihat` | Hanya pasangan `mapelId × kelasId` yang diampu pada periode aktif; feedback hanya utas yang dikirim/ditujukan kepadanya atau kelas binaan. |
| `GURU` + Wali Kelas (tertugas) | **Keputusan resmi** (aktif) | Sama dengan `GURU` + `/rapor` (GET/POST `AJUKAN`, `TERBITKAN`), `/leger` (GET), `/rapor/cetak` (GET setelah `TERBIT`), `/klasemen` (GET) | Tambahan: `rapor:ajukan`, `leger:lihat`, `rapor:cetak`, `klasemen:lihat`, `tindak_lanjut:buat` di kelas binaan | Pasangan mapel × kelas yang diampu + seluruh mapel di kelas binaan (`kelasWali`). |
| `BK` | **Keputusan resmi** (aktif) | `/sesi`, `/ringkasan`, `/bawah-ambang`, `/ujian` (GET), `/tindak-lanjut` (GET), `/tindak-lanjut/[id]` (GET), `/notifikasi` (GET/POST), `/kalender`, `/profil`, `/profil/foto` | `dasbor`, `bawah_ambang:lihat`, `ujian:lihat`, `tindak_lanjut:lihat`, `notifikasi:lihat`, `kalender:lihat` | Seluruh sekolah (**baca saja**; tidak dapat mengubah nilai, mencatat ujian, atau membuat tindak lanjut). Cakupan akhir **Menunggu keputusan sekolah**. |
| `ADMIN` | **Menunggu keputusan sekolah** (CR-003) | `/sesi`, `/ringkasan`, `/bawah-ambang`, `/ujian` (GET/POST), `/tindak-lanjut` (GET/POST), `/tindak-lanjut/[id]` (GET/PATCH), `/rapor` (GET saja), `/leger` (GET), `/rapor/cetak` (GET setelah `TERBIT`), `/notifikasi` (GET/POST), `/klasemen` (GET), `/kalender`, `/ambang` (GET/POST), `/profil`, `/profil/foto` | `dasbor`, `kelengkapan:lihat`, `bawah_ambang:lihat`, `ujian:lihat`, `ujian:catat`, `tindak_lanjut:lihat`, `tindak_lanjut:buat`, `leger:lihat`, `rapor:cetak`, `notifikasi:lihat`, `klasemen:lihat`, `kalender:lihat`, `ambang:atur` | Seluruh sekolah (tidak punya `nilai:input`, `rapor:ajukan`, `rapor:tinjau`, atau `feedback:lihat`). |
| `KEPALA_SEKOLAH` | **Aktif untuk monitoring** (CR-003 parsial, 20 Des 2026) | `/sesi`, `/ringkasan`, `/bawah-ambang`, `/ujian` (GET), `/tindak-lanjut` (GET), `/tindak-lanjut/[id]` (GET), `/rapor` (GET/POST `MINTA_REVISI`, `SETUJUI`), `/leger` (GET), `/rapor/cetak` (GET setelah `TERBIT`), `/feedback` (GET/POST/PATCH), `/notifikasi` (GET/POST), `/klasemen` (GET), `/kalender`, `/profil`, `/profil/foto` | `dasbor`, `kelengkapan:lihat`, `bawah_ambang:lihat`, `ujian:lihat`, `tindak_lanjut:lihat`, `rapor:tinjau`, `leger:lihat`, `rapor:cetak`, `feedback:lihat`, `feedback:kirim`, `feedback:kelola`, `notifikasi:lihat`, `klasemen:lihat`, `kalender:lihat` | Seluruh sekolah (tidak punya `nilai:input`, `ambang:atur`, `ujian:catat`, `tindak_lanjut:buat`, `rapor:ajukan`). |
| `SISWA` | **Menunggu keputusan sekolah** (CR-003) | `/sesi`, `/saya` (GET), `/rapor/cetak` (GET milik sendiri setelah `TERBIT`), `/notifikasi` (GET/POST), `/klasemen` (GET, tanpa daftar teman), `/kalender`, `/profil`, `/profil/foto` | `dasbor`, `kalender:lihat`, `notifikasi:lihat`, `nilai_saya:lihat` (bila `siswaId` tertaut), `rapor:cetak` (bila `siswaId` tertaut), `klasemen:lihat` (bila `siswaId` tertaut) | Hanya data milik sendiri (`siswaId` tertaut NIS). Nilai hanya muncul jika status rapor periode `TERBIT`. Klasemen hanya mengembalikan podium 3 besar kelas + posisi sendiri (`daftar: null`). |

---

## 4. Alur Bisnis

### A. Alur Nilai dan Penerbitan Rapor

Berdasarkan `src/domain/rapor.ts` dan `src/lib/layanan.ts`:

```text
[DRAF] --(GURU: finalisasi nilai)--> [nilai FINAL]
   |
   v  (WALI_KELAS: AJUKAN)
[DIAJUKAN]  <--- nilai terkunci untuk guru sejak tahap ini
   |
   +--- (KEPALA_SEKOLAH: MINTA_REVISI, wajib catatan) ---> [PERLU_REVISI] --- (WALI_KELAS: AJUKAN ulang) ---> [DIAJUKAN]
   |
   +--- (KEPALA_SEKOLAH: SETUJUI) ---> [DISETUJUI]
                                            |
                                            v  (WALI_KELAS: TERBITKAN)
                                         [TERBIT] ---> (SISWA: lihat di /saya)
```

| Langkah | Pelaku | Status di Kode | Status Kebijakan |
|---|---|---|---|
| 1. Input & simpan nilai sebagai `DRAF` | `GURU` pengampu | **Terverifikasi dari implementasi** (`POST /api/v1/nilai`) | Aktif (akses `GURU` resmi) |
| 2. Finalisasi nilai (`FINAL`, angka 0-100, tidak kosong) | `GURU` pengampu | **Terverifikasi dari implementasi** (`POST /api/v1/nilai`) | Aktif (akses `GURU` resmi) |
| 3. Pengajuan rapor kelas (`AJUKAN`) | `WALI_KELAS` | **Terverifikasi dari implementasi** (`POST /api/v1/rapor`) | **Menunggu keputusan sekolah** (SOP rapor) |
| 4. Minta revisi (`MINTA_REVISI`, wajib catatan) atau setujui (`SETUJUI`) | `KEPALA_SEKOLAH` | **Terverifikasi dari implementasi** (`POST /api/v1/rapor`) | **Menunggu keputusan sekolah** (CR-003 & SOP rapor — belum aktif) |
| 5. Penerbitan rapor kelas (`TERBITKAN`) | `WALI_KELAS` | **Terverifikasi dari implementasi** (`POST /api/v1/rapor`) | Tergantung langkah 4 (**Menunggu keputusan sekolah**) |
| 6. Akses rapor oleh siswa (`/saya`) | `SISWA` | **Terverifikasi dari implementasi** (`GET /api/v1/saya`) | **Menunggu keputusan sekolah** (CR-003 — belum aktif) |

*Catatan:* Setiap perubahan nilai tercatat di `RiwayatNilai`, dan setiap aksi rapor tercatat di `FeedbackRapor` (`aksi`, `statusBaru`, `catatan`, `oleh`, `olehNama`, `olehPeran`, `pada`).

### B. Pembedaan Status Nilai Kosong, Nilai Belum Final, dan Tidak Ikut Ujian

**Terverifikasi dari implementasi** (`src/domain/nilai.ts`, `src/domain/ujian.ts`):

- **`BELUM_ADA_NILAI`**: `nilaiAkhir === null`. **Tidak pernah** otomatis diartikan sebagai siswa tidak mengikuti ujian.
- **`NILAI_BELUM_FINAL`**: `status === "DRAF"`. Tidak dihitung sebagai di bawah KKM/KKTP dan tidak diikutkan dalam klasemen.
- **Catatan keikutsertaan ujian** (`CatatanUjian.status`): `BELUM_DIVERIFIKASI`, `TIDAK_IKUT`, `SUSULAN_DIJADWALKAN`, `SUSULAN_SELESAI`. Hanya muncul jika dicatat eksplisit oleh petugas berwenang (`GURU` pengampu atau `ADMIN` jika CR-003 disetujui). Alasan bersifat opsional dan disimpan apa adanya jika dicatat.

### C. Aturan dan Histori Tindak Lanjut

**Terverifikasi dari implementasi** (`src/domain/tindak-lanjut.ts`, `src/lib/layanan.ts`):

- **Sumber pemicu (`SumberTindakLanjut`):** `BAWAH_AMBANG` atau `CATATAN_UJIAN`.
- **Kategori (`KategoriTindakLanjut`):** `KLARIFIKASI_NILAI`, `REMEDIAL`, `UJIAN_SUSULAN`, `KONSULTASI_AKADEMIK`.
- **Status (`StatusTindakLanjut`):** `PERLU_DITINJAU`, `DIJADWALKAN` (wajib `rencanaTanggal`), `BERJALAN`, `SELESAI` (wajib `hasil` dan `selesaiTanggal`), `DIBATALKAN`.
- **Penanggung jawab:** harus merupakan guru pengampu mapel atau wali kelas siswa (`penanggungJawabGuruId`).
- **Audit trail:** setiap pembuatan dan perubahan status disimpan ke `RiwayatTindakLanjut` (`statusLama`, `statusBaru`, `catatan`, `oleh`, `olehNama`, `pada`).
- **Batasan komunikasi:** tidak ada pengiriman pesan otomatis ke siswa, orang tua, maupun layanan eksternal.

### D. Feedback Dua Arah, Notifikasi Event-Driven, dan Pembaruan Realtime (Addendum 20 Des 2026)

- **Feedback dua arah (`src/domain/feedback.ts`, `/feedback`):** Guru/Wali Kelas dapat mengirim utas feedback (`PROSES_RAPOR`, `KENDALA_AKADEMIK`, `PERTANYAAN`, `ARAHAN`) ke Kepala Sekolah; Kepala Sekolah dapat membalas, meminta tindak lanjut (`PERLU_TINDAK_LANJUT`), atau menandai selesai (`SELESAI`). Guru hanya melihat utas yang dikirimnya, ditujukan kepadanya, atau terkait kelas binaannya. Akses `KEPALA_SEKOLAH` tetap terkunci gerbang CR-003.
- **Notifikasi event-driven (`src/domain/notifikasi.ts`, `/notifikasi`, `NotifikasiBell`):** Dibuat tepat sekali saat kejadian nyata terjadi (`eventKey` unik): `FEEDBACK_BARU`, `FEEDBACK_BALASAN`, `RAPOR_DIAJUKAN`, `RAPOR_REVISI`, `RAPOR_DISETUJUI`, `RAPOR_TERBIT`, `TINDAK_LANJUT_DITUGASKAN`, `TINDAK_LANJUT_DIPERBARUI`. Membuka atau memuat ulang dashboard bersifat read-only dan tidak pernah membuat notifikasi duplikat. Pencocokan penerima ketat (`penerimaSub`, `penerimaGuruId`, `penerimaSiswaId`, `penerimaPeran`) tanpa membocorkan nilai atau data siswa ke pihak tak berwenang.
- **Pembaruan realtime (Polling ETag/304):** Dipilih polling berkala berbasis `ETag`/`If-None-Match` (`304 Not Modified`) dengan jeda eksplisit **15 detik** saat tab aktif (otomatis berhenti saat tab tersembunyi). Ini **bukan** WebSocket/SSE penuh; keterbatasan jeda dijelaskan eksplisit pada komponen `StatusPembaruan` beserta waktu pemeriksaan terakhir dan banner fallback + tombol `Muat ulang` bila sinkron latar belakang gagal.
- **Keterbatasan referensi PDF SD:** File `Panduan Lengkap e-Rapor SD 20251.pdf` (`36,8 MB`) di workspace tidak dapat diekstrak oleh alat pembaca PDF karena ukuran/formatnya, sehingga adaptasi mengikuti kebutuhan pada Addendum tanpa menyalin fitur SD (P5, Dapodik, presensi).

---

## 5. Aturan Akademik

| Topik | Aturan pada Kode Saat Ini | Status | Catatan / Yang Belum Diputuskan |
|---|---|---|---|
| **KKM / KKTP per mapel & periode** | Tabel `ambang_ketuntasan` memiliki PK `(periodeId, mapelId)` dengan kolom `istilah` (`KKM` atau `KKTP`), `nilai` (`Decimal(5,2)`), dan `sumber` wajib (mis. nomor SK/notulen). `sekolah.kkm_kktp` global dari PHP lama **tidak** diimpor. | **Terverifikasi dari implementasi** / **Menunggu keputusan sekolah** | Daftar resmi KKM/KKTP per mapel dan ketetapan istilah (`KKM` vs `KKTP`) belum ditetapkan sekolah. |
| **Mapel tanpa ambang resmi** | Berstatus `AMBANG_BELUM_DITETAPKAN` dan **tidak dihitung** sebagai siswa di bawah ambang. | **Terverifikasi dari implementasi** | Tidak ada fallback ke angka global buatan. |
| **Perhitungan nilai di bawah ambang** | Hanya nilai dengan `status === "FINAL"` dan `nilaiAkhir < ambang.nilai` yang masuk daftar bawah ambang. Satu fungsi kanonis `layanan.hitungBawahAmbang` digunakan bersama oleh `/api/v1/ringkasan` dan `/api/v1/bawah-ambang`. | **Terverifikasi dari implementasi** | — |
| **Pemetaan mapel wajib & pilihan** | Model `Mapel` memiliki `wajib` (`Boolean`) dan `wajibTerkonfirmasi` (`Boolean`, default `false`). Impor dump lama menebak nilai `wajib` dari `kelompok_mapel` dan menandainya belum terkonfirmasi. | **Menunggu keputusan sekolah** | Sekolah harus memvalidasi daftar mapel wajib vs pilihan per tingkat/jurusan sebelum klasemen dianggap resmi. |
| **Rumus klasemen (`RATA_WAJIB_V1`)** | Rata-rata nilai akhir `FINAL` seluruh mapel wajib kelas siswa. Siswa diikutkan hanya bila **seluruh** mapel wajib memiliki nilai `FINAL` dan berstatus `AKTIF`. Nilai kosong/draf tidak pernah dihitung `0`. Pembulatan 2 desimal *half-up*. Nilai sama mendapat peringkat sama (`1, 1, 3`). Dihitung ulang di server setiap permintaan (`ETag` + `304`). | **Terverifikasi dari implementasi** / **Menunggu keputusan sekolah** (`BELUM RESMI`) | Menggantikan 2 rumus PHP lama (SUM vs rata-rata dengan kosong = 0). Belum disahkan sebagai rumus resmi sekolah. |
| **Privasi klasemen** | Bukan informasi publik. `ADMIN`, `KEPALA_SEKOLAH`, dan `WALI_KELAS` melihat sesuai cakupan; `SISWA` (bila CR-003 disetujui) dirancang melihat podium 3 besar kelas + posisi sendiri tanpa daftar seluruh teman (`daftar: null`). | **Terverifikasi dari implementasi** / **Menunggu keputusan sekolah** | Sekolah perlu mengonfirmasi apakah siswa boleh melihat nama 3 besar kelasnya atau hanya peringkat pribadinya sendiri. |
| **Kalender akademik** | Locale `id-ID`, zona waktu `Asia/Jakarta`, awal minggu Senin, tanggal disimpan sebagai string `YYYY-MM-DD`. Kategori: `UJIAN`, `TENGGAT_NILAI`, `REVIEW_RAPOR`, `PEMBAGIAN_RAPOR`, `REMEDIAL_SUSULAN`, `LAINNYA`. Wajib kolom `sumber`. Tanpa fitur catatan/tambah/hapus/pin pribadi. | **Terverifikasi dari implementasi** / **Menunggu keputusan sekolah** | Belum ada sumber data kalender pendidikan resmi sekolah maupun penetapan peran pengelola agenda. |

---

## 6. Arsitektur dan Integrasi

### Stack Aktual (`smktiaranusaapps/eraport-v2/package.json`)

- **Framework & runtime:** Next.js `16.4.6` (App Router), React `19.3.1`, TypeScript `5.9.3` — **Terverifikasi dari implementasi**.
- **UI & styling:** Tailwind CSS `^4.1.11` (`@tailwindcss/postcss`), struktur komponen gaya shadcn (`components.json`, `src/components/ui/`), `lucide-react` `^0.544.0`, `clsx`, `tailwind-merge` — **Terverifikasi dari implementasi**.
- **Validasi & ORM:** Zod `4.6.7`, Prisma `6.19.0` (`@prisma/client` + `prisma`) — **Terverifikasi dari implementasi**.
- **Animasi landing (dimuat dinamis client-side):** `three` `^0.180.0`, `@dimforge/rapier3d-compat` `^0.14.0`, `gsap` `^3.13.0` dengan fallback statis bila WebGL gagal atau `prefers-reduced-motion` aktif — **Terverifikasi dari implementasi** (render 3D & bundle produksi **Belum diuji / belum dapat diverifikasi**).

### Batas Aplikasi dan Database

- eRapor v2 adalah aplikasi mandiri (port dev `3304`) dengan database **PostgreSQL baru** khusus eRapor melalui `DATABASE_URL` (`src/lib/store/prisma-store.ts`).
- Saat `DATABASE_URL` tidak tersedia pada pengembangan lokal, `ambilStore()` (`src/lib/store/index.ts`) menggunakan `MemoryStore` kosong (tanpa data contoh/sintetis).
- Database MySQL lama (`eraport.smktiaranusa.sch.id`) hanya berfungsi sebagai **sumber impor satu kali** (`scripts/impor-eraport-lama.ts`), tanpa sinkronisasi balik.

### Alur SSO Humanis Insight

**Terverifikasi dari implementasi** (`src/lib/oidc.ts`, `src/app/api/auth/{login,callback,logout}/route.ts`, `Humanis-Insight/backend/src/infrastructure/oidc/oidc-provider-service.ts:98-102,166`):

1. **Client ID terdaftar di IdP Humanis:** **`eraport-app`** (bukan `erapor-app` seperti tertulis keliru di `assets/prompt-asli/01-master-prompt-pembangunan-erapor.md:22`).
2. **Redirect URI dev:** `http://localhost:3304/api/auth/callback`. **Produksi:** berasal dari `ERAPORT_APP_URL` di server Humanis (`<origin>/api/auth/callback`).
3. **Alur login:** `GET /api/auth/login` membuat PKCE `S256` (`verifier`/`challenge`), `state`, `nonce` -> cookie `eraport_oidc_flow` (5 menit, HttpOnly, SameSite=Lax) -> redirect ke `${OIDC_ISSUER}/api/oidc/authorize`.
4. **Callback:** `GET /api/auth/callback` memvalidasi `state`, menukar `code` + `code_verifier` ke `/api/oidc/token`, mengambil JWKS (`/api/oidc/jwks`, cache 10 menit + refresh otomatis saat gagal), memverifikasi RS256 (`iss`, `aud`, `exp`, `nonce`), memeriksa gerbang CR-003 (`peranBolehMasuk`), lalu menerbitkan cookie `eraport_session` (60 menit).
5. **Logout:** `POST /api/auth/logout` (cek Same-Origin) menghapus cookie sesi & flow (`Max-Age=0`) lalu redirect `303` ke `${OIDC_ISSUER}/api/oidc/logout?post_logout_redirect_uri=<origin>/`.
6. **Status uji:** Lulus dengan IdP tiruan (`tests/sso-api.test.ts`); **Belum diuji / belum dapat diverifikasi** end-to-end dengan IdP Humanis live.

### Integrasi Antar-Layanan

| Integrasi | Status di Kode | Status Verifikasi | Catatan |
|---|---|---|---|
| **Sinkron foto profil dua arah** (`eraport-v2` <-> `Humanis-Insight`) | **Terverifikasi dari implementasi** (`src/lib/sync-photo-humanis.ts`, service JWT RS256 `typ: service+jwt`, `sub: eraport-v2`, `aud: smk-tiara-nusa-services`) | **Belum diuji / belum dapat diverifikasi** (live) | Repo aktif `Humanis-Insight/backend/src/domain/reporting/field-compliance.ts:280` **sudah** mendaftarkan `'eraport-v2': 'ERAPORT'`. Dokumen `README.md`, `LAPORAN.md`, `CR-003`, dan komentar `sync-photo-humanis.ts` masih menyatakan belum terdaftar (karena merujuk kondisi 19 Des 2026 / snapshot lama). |
| **Pengiriman ringkasan laporan / feedback eRapor ke Humanis Insight** | **Belum ada di kode** | **Menunggu keputusan sekolah** | `FeedbackRapor` hanya tersimpan lokal di DB eRapor. Belum ada adapter outbox/service API laporan ke Humanis. |

---

## 7. Model Data dan Impor

### Entitas dan Enum (`smktiaranusaapps/eraport-v2/prisma/schema.prisma`)

**Terverifikasi dari implementasi** — seluruh **23 model** dan **14 enum** di `schema.prisma`:

**Enum (14):** `Semester` (`GANJIL`, `GENAP`), `StatusSiswa` (`AKTIF`, `PINDAH`, `NONAKTIF`), `StatusNilai` (`DRAF`, `FINAL`), `Istilah` (`KKM`, `KKTP`), `StatusCatatanUjian` (`BELUM_DIVERIFIKASI`, `TIDAK_IKUT`, `SUSULAN_DIJADWALKAN`, `SUSULAN_SELESAI`), `StatusTindakLanjut` (`PERLU_DITINJAU`, `DIJADWALKAN`, `BERJALAN`, `SELESAI`, `DIBATALKAN`), `KategoriTindakLanjut` (`KLARIFIKASI_NILAI`, `REMEDIAL`, `UJIAN_SUSULAN`, `KONSULTASI_AKADEMIK`), `SumberTindakLanjut` (`BAWAH_AMBANG`, `CATATAN_UJIAN`), `KategoriAgenda` (`UJIAN`, `TENGGAT_NILAI`, `REVIEW_RAPOR`, `PEMBAGIAN_RAPOR`, `REMEDIAL_SUSULAN`, `LAINNYA`), `StatusRapor` (`DRAF`, `DIAJUKAN`, `PERLU_REVISI`, `DISETUJUI`, `TERBIT`), `AksiRapor` (`AJUKAN`, `MINTA_REVISI`, `SETUJUI`, `TERBITKAN`), `StatusFeedback` (`BARU`, `DIBALAS`, `PERLU_TINDAK_LANJUT`, `SELESAI`), `KategoriFeedback` (`PROSES_RAPOR`, `KENDALA_AKADEMIK`, `PERTANYAAN`, `ARAHAN`), `JenisNotifikasi` (`FEEDBACK_BARU`, `FEEDBACK_BALASAN`, `RAPOR_DIAJUKAN`, `RAPOR_REVISI`, `RAPOR_DISETUJUI`, `RAPOR_TERBIT`, `TINDAK_LANJUT_DITUGASKAN`, `TINDAK_LANJUT_DIPERBARUI`).

| Kelompok | Model (`@@map`) | Primary Key / Unique Penting | Catatan Kolom Kunci |
|---|---|---|---|
| Master & Periode | `Periode` (`periode`) | `id`; unique `(tahunAjaran, semester)` | `tahunAjaran`, `semester`, `aktif`, `mulai`, `selesai` |
| Master & Periode | `Kelas` (`kelas`) | `id`; unique `nama` | `tingkat`, `program`, `legacyId` |
| Master & Periode | `Guru` (`guru`) | `id`; unique `nip?`, `username?`, `legacyId?` | `nama` (NIP opsional; penautan via `username` bila tanpa NIP) |
| Master & Periode | `Mapel` (`mapel`) | `id`; unique `legacyId?` | `kode?`, `nama`, `kelompok`, `tingkatJurusan?`, `wajib`, `wajibTerkonfirmasi` (default `false`), `urutan` |
| Master & Periode | `Pengampu` (`pengampu`) | PK komposit `(periodeId, mapelId, kelasId)` | `guruId` |
| Master & Periode | `Wali` (`wali_kelas`) | PK komposit `(periodeId, kelasId)` | `guruId` (sumber pengenalan `WALI_KELAS`) |
| Master & Periode | `Siswa` (`siswa`) | `id`; unique `nis`, `legacyId?`; index `(kelasId)` | `nisn?`, `nama`, `kelasId`, `status` (default `AKTIF`) |
| Penilaian | `Ambang` (`ambang_ketuntasan`) | PK komposit `(periodeId, mapelId)` | `istilah` (`KKM`/`KKTP`), `nilai` `Decimal(5,2)`, `sumber`, `ditetapkanOleh`, `ditetapkanPada` |
| Penilaian | `Nilai` (`nilai`) | PK komposit `(periodeId, siswaId, mapelId)`; index `(periodeId, mapelId)` | `nilaiAkhir?` `Decimal(5,2)`, `status` (default `DRAF`), `diperbaruiOleh`, `diperbaruiPada` (belum ada kolom komponen asesmen) |
| Penilaian | `RiwayatNilai` (`riwayat_nilai`) | `id`; index `(periodeId, mapelId)` | `nilaiLama?`, `nilaiBaru?`, `statusLama?`, `statusBaru`, `oleh`, `olehNama`, `pada` |
| Ujian & TL | `Ujian` (`ujian`) | `id` | `periodeId`, `mapelId`, `nama`, `tanggal` |
| Ujian & TL | `CatatanUjian` (`catatan_ujian`) | `id`; unique `(ujianId, siswaId)` | `status`, `alasan?`, `dicatatOleh`, `dicatatPada`, `diperbaruiPada` |
| Ujian & TL | `TindakLanjut` (`tindak_lanjut`) | `id`; index `(periodeId, siswaId)` | `periodeId`, `siswaId`, `mapelId`, `ujianId?`, `sumber`, `kategori`, `penanggungJawabGuruId`, `catatan`, `rencanaTanggal?`, `selesaiTanggal?`, `status`, `hasil?`, `dibuatOleh`, `dibuatPada`, `diperbaruiPada` |
| Ujian & TL | `RiwayatTindakLanjut` (`riwayat_tindak_lanjut`) | `id`; index `(tindakLanjutId)` | `statusLama?`, `statusBaru`, `catatan?`, `oleh`, `olehNama`, `pada` |
| Kalender & Rapor | `Agenda` (`agenda_akademik`) | `id` | `periodeId`, `judul`, `kategori`, `mulai`, `selesai`, `keterangan?`, `dibatalkan`, `sumber` |
| Kalender & Rapor | `RaporKelas` (`rapor_kelas`) | PK komposit `(periodeId, kelasId)` | `status` (default `DRAF`), `diperbaruiPada` |
| Kalender & Rapor | `FeedbackRapor` (`feedback_rapor`) | `id`; index `(periodeId, kelasId)` | `aksi`, `statusBaru`, `catatan?`, `oleh`, `olehNama`, `olehPeran`, `pada` |
| Sistem & Profil | `VersiData` (`versi_data`) | `id` (default `1`) | `versi` (counter untuk ETag klasemen real-time) |
| Sistem & Profil | `ProfilePhoto` (`profile_photo`) | `subject` | `mime`, `bytes`, `updatedAt` |
| Komunikasi (Addendum) | `FeedbackUtas` (`feedback_utas`) | `id`; index `(periodeId, diperbaruiPada)` | `kelasId?`, `mapelId?`, `kategori`, `subjek`, `pengirim*`, `penerima*`, `status` |
| Komunikasi (Addendum) | `BalasanFeedback` (`balasan_feedback`) | `id`; index `(feedbackId, pada)` | `isi`, `olehSub`, `olehNama`, `olehPeran`, `pada` |
| Komunikasi (Addendum) | `RiwayatFeedback` (`riwayat_feedback`) | `id`; index `(feedbackId, pada)` | `statusLama?`, `statusBaru`, `catatan?`, `oleh*`, `pada` |
| Komunikasi (Addendum) | `Notifikasi` (`notifikasi`) | `id`; unique `eventKey` | `penerimaSub?`, `penerimaGuruId?`, `penerimaPeran?`, `penerimaSiswaId?`, `jenis`, `judul`, `ringkasan`, `tautan`, `dibacaPada?`, `dibuatPada` |

*Catatan skema:* Pada `schema.prisma`, relasi antar tabel ditulis sebagai kolom scalar ID (`kelasId`, `siswaId`, `mapelId`, `guruId`, `periodeId`, dll.) tanpa deklarasi `@relation` Prisma foreign key eksplisit. Validasi referensi saat ini dijaga pada lapisan aplikasi (`src/lib/layanan.ts`). Pertimbangkan apakah foreign key SQL eksplisit diperlukan saat migrasi awal dibuat (**Usulan**).

### Aturan Impor Satu Kali dari MySQL Lama (`src/lib/impor/eraport-lama.ts`, `scripts/impor-eraport-lama.ts`)

- **Kunci pencocokan:** siswa melalui `nis` unik, guru/mapel melalui `legacyId`, kelas melalui nama kelas.
- **NIS kosong atau ganda:** dilewati dan dicatat ke daftar peringatan.
- **Guru tanpa NIP:** ditautkan menggunakan `username` Humanis. Menurut catatan pratinjau dump lama di `LAPORAN.md`, **21 dari 22 guru** tidak memiliki NIP sehingga kecocokan `username` perlu divalidasi sekolah.
- **Nilai `0.00`:** diimpor sebagai `null` (kosong), bukan nol, dengan status bawaan `DRAF`.
- **Periode:** tabel nilai lama tidak memiliki kolom periode sehingga seluruh nilai lama diarahkan ke satu periode dari `sekolah.tahun_pelajaran/semester` (atau flag `--periode`).
- **KKM global lama (`sekolah.kkm_kktp`):** **tidak** diimpor.
- **Tabel `absensi` dan `users` lama:** **tidak** diimpor (di luar scope / diganti SSO Humanis).
- **Mapel wajib/pilihan:** ditebak dari `kelompok_mapel` dengan `wajibTerkonfirmasi = false`; wajib divalidasi sekolah sebelum klasemen diresmikan.

### BLOCKER: Migrasi SQL Prisma Belum Ada

- **Terverifikasi dari implementasi:** Folder `smktiaranusaapps/eraport-v2/prisma/migrations/` saat ini **hanya berisi `migration_lock.toml`** dan **belum memiliki file `migration.sql` awal**.
- **Dampak:** Perintah `npm run db:migrate` (`prisma migrate deploy`) di `package.json` dan `README.md` tidak akan membentuk tabel apa pun pada database PostgreSQL baru sampai migrasi awal dibuat, ditinjau, dan diuji.
- **Status `PrismaStore`:** **Belum diuji / belum dapat diverifikasi** terhadap PostgreSQL sungguhan.

---

## 8. Kontrak API

Seluruh **23 route handler** yang benar-benar ada di `smktiaranusaapps/eraport-v2/src/app/api/`:

*Catatan:* Belum ada endpoint manajemen agenda kalender maupun webhook laporan ke Humanis. Endpoint `/api/v1/rapor/cetak` menyediakan pratinjau JSON dan unduh **DRAF PDF** tanpa kop/cap/TTD resmi.

| Endpoint | Metode | Fungsi | Peran / Akses | Cakupan Data | Input / Output Utama | Validasi & Error Utama | Cache / ETag | Status Verifikasi |
|---|---|---|---|---|---|---|---|---|
| `/api/auth/login` | `GET` | Mulai OIDC PKCE S256 ke Humanis | Publik | — | Query `returnTo?` -> `302` ke IdP + cookie `eraport_oidc_flow` | `503` jika OIDC belum dikonfigurasi; `safeReturnPath` cegah open redirect | — | Teruji IdP tiruan (`tests/sso-api.test.ts`); live **Belum diuji** |
| `/api/auth/callback` | `GET` | Tukar authorization code, verifikasi RS256 JWKS, terbitkan sesi | Publik (state + flow cookie) | — | Query `code`, `state`, `error?` -> `302` ke tujuan + cookie `eraport_session` | `403` halaman ditolak (tanpa peran / pra-CR-003); redirect `?error=` bila gagal state/token/JWKS/nonce | — | Teruji IdP tiruan; live **Belum diuji** |
| `/api/auth/logout` | `POST` | Hapus sesi lokal & redirect ke end-session Humanis | Sesi/Same-Origin | — | Empty body -> `303` ke Humanis logout + `Max-Age=0` cookies | `403` jika asal (Origin/Referer) tidak cocok | — | Teruji unit (`tests/sso-api.test.ts`); live **Belum diuji** |
| `/api/v1/health` | `GET` | Cek hidup layanan | Publik | — | `{ ok: true, aplikasi: "eraport-v2" }` | — | Default | **Terverifikasi dari implementasi** |
| `/api/v1/sesi` | `GET` | Identitas, label peran, daftar izin UI, status penautan | Semua peran masuk | Diri sendiri | `{ nama, peran, labelPeran, izin[], tertaut }` | `401` sesi invalid/habis, `403` pra-CR-003 | Default | Teruji unit/harness |
| `/api/v1/ringkasan` | `GET` | Ringkasan dasbor akademik | Non-siswa (dan siswa untuk kalender/status dasar) | Sesuai `cakupanAktor` | Ringkasan nilai, bawah ambang (`hitungBawahAmbang`), ujian, TL, rapor | `401`, `403`, `503` store belum siap | Default | Teruji unit/harness; DB live **Belum diuji** |
| `/api/v1/nilai` | `GET`, `POST` | Muat lembar nilai & simpan `DRAF`/`FINAL` | `GET`/`POST`: `GURU` pengampu | Pasangan `mapel × kelas` diampu | `GET ?mapel&kelas`; `POST { mapelId, kelasId, status, entri[] }` | `400` (`>80` baris, nilai di luar 0-100, kosong di `FINAL`), `403` asal/cakupan, `409` terkunci | Default | Teruji unit/harness; DB live **Belum diuji** |
| `/api/v1/bawah-ambang` | `GET` | Daftar siswa dengan nilai `FINAL` di bawah KKM/KKTP | `ADMIN`, `KEPALA_SEKOLAH`, `BK`, `GURU` | Sesuai `cakupanAktor` | Output `layanan.hitungBawahAmbang` (sama dengan dasbor) | `401`, `403` | Default | Teruji unit/harness; DB live **Belum diuji** |
| `/api/v1/ujian` | `GET`, `POST` | Lihat daftar catatan ujian & catat ketidakhadiran ujian | `GET`: non-siswa; `POST`: `GURU` pengampu / `ADMIN` | Sesuai `cakupanAktor`; `POST` wajib pengampu atau `ADMIN` | `POST { ujianId, siswaId, status, alasan? }` -> `{ ok: true }` | `400` status tak dikenal/transisi awal salah, `403`, `404`, `409` transisi tidak sah | Default | Teruji unit/harness; DB live **Belum diuji** |
| `/api/v1/tindak-lanjut` | `GET`, `POST` | Daftar tindak lanjut & buat catatan baru | `GET`: non-siswa; `POST`: `ADMIN` / `GURU` (pengampu/wali) | Sesuai `tlDalamCakupan` | `POST { sumber, siswaId, mapelId, ujianId?, kategori, catatan, rencanaTanggal?, penanggungJawabGuruId? }` -> `201` | `400`, `403`, `404`, `409` | Default | Teruji unit/harness; DB live **Belum diuji** |
| `/api/v1/tindak-lanjut/[id]` | `GET`, `PATCH` | Detail + riwayat & pembaruan status tindak lanjut | `GET`: non-siswa; `PATCH`: sesuai izin/penanggung jawab | Sesuai `tlDalamCakupan` | `PATCH { status, rencanaTanggal?, selesaiTanggal?, hasil?, catatan? }` | `400`, `403`, `404`, `409` | Default | Teruji unit/harness; DB live **Belum diuji** |
| `/api/v1/rapor` | `GET`, `POST` | Kesiapan rapor kelas & aksi alur rapor | `GET`: `WALI`, `KEPALA_SEKOLAH`, `ADMIN`; `POST`: `WALI` (`AJUKAN`/`TERBITKAN`), `KEPALA_SEKOLAH` (`MINTA_REVISI`/`SETUJUI`) | `WALI`: kelas binaan; `KS`/`ADMIN`: seluruh sekolah | `POST { kelasId, aksi, catatan? }` | `400` aksi tak dikenal, `403`, `404`, `409` transisi status invalid / catatan revisi kosong | Default | Teruji unit/harness; alur penuh **Menunggu CR-003** |
| `/api/v1/ambang` | `GET`, `POST` | Lihat & tetapkan KKM/KKTP per mapel periode aktif | `ADMIN` saja | Seluruh mapel | `POST { mapelId, nilai, istilah, sumber }` -> `{ ok: true }` | `400` (bukan 0-100, bukan `KKM`/`KKTP`, `sumber` kosong), `403`, `404`, `409` | Default | Teruji unit/harness; **Menunggu CR-003** |
| `/api/v1/klasemen` | `GET` | Hitung klasemen akademik dari nilai final terkini | `ADMIN`, `KEPALA_SEKOLAH`, `WALI`, `SISWA` tertaut | `SISWA`: podium 3 besar kelas + posisi sendiri (`daftar: null`); lainnya sesuai izin | Query `cakupan` (`kelas`/`tingkat`/`program`/`semua`), `nilai?`, `periode?` | `400` cakupan tak dikenal, `401`, `403` | `ETag` + `If-None-Match` -> `304`; `private, no-cache` | Teruji unit/harness; rumus **BELUM RESMI** |
| `/api/v1/kalender` | `GET` | Kalender bulan & daftar agenda sekolah | Semua peran masuk | Agenda resmi periode | Query `tahun` (2000-2100), `bulan` (1-12), `kategori?` | `400` bulan/tahun tak sah, `401`, `403` | Default | Teruji unit/harness; sumber agenda resmi belum ada |
| `/api/v1/saya` | `GET` | Rapor & perkembangan nilai milik siswa | `SISWA` tertaut saja | Data diri sendiri, periode `TERBIT` saja | Data identitas siswa + daftar periode & nilai terbit | `401`, `403` bukan siswa / belum tertaut NIS | Default | Teruji unit/harness; **Menunggu CR-003** |
| `/api/v1/profil` | `GET` | Status profil & versi foto untuk menu akun/lanyard | Semua peran masuk | Diri sendiri | `{ sso: true, photoVersion, photoAvailable }` | `401` | `no-store` | Teruji unit; sinkron Humanis live **Belum diuji** |
| `/api/v1/profil/foto` | `GET`, `PUT`, `DELETE` | Ambil, unggah, dan hapus foto profil | Semua peran masuk | Diri sendiri | `PUT` raw image bytes (maks `1 MB`) -> `{ photoVersion, tersinkron }` | `400`, `401`, `403` asal asing, `413` `>1 MB`, `415` bukan JPG/PNG/WebP | `GET`: `private` (`immutable` bila `?v=`), `nosniff`, CSP `default-src 'none'` | Teruji unit (`tests/sso-api.test.ts`); sinkron live **Belum diuji** |
| `/api/v1/feedback` | `GET`, `POST` | Daftar utas & kirim feedback baru | `GURU`, `KEPALA_SEKOLAH` (terkunci CR-003) | Sesuai `feedbackDalamCakupan` | `POST { kategori, subjek, isi, kelasId?, mapelId?, penerimaGuruId? }` -> `201` | `400`, `403` (termasuk BK/Siswa), `404` | `ETag` + `304`; `private, no-cache` | Teruji unit (`tests/addendum.test.ts`); DB live **Belum diuji** |
| `/api/v1/feedback/[id]` | `PATCH` | Balas atau ubah status feedback | `GURU`, `KEPALA_SEKOLAH` (terkunci CR-003) | Sesuai `feedbackDalamCakupan` | `PATCH { isi?, status? }` | `400`, `403`, `404` | Default | Teruji unit (`tests/addendum.test.ts`) |
| `/api/v1/notifikasi` | `GET`, `POST` | Ambil notifikasi (read-only) & tandai dibaca | Semua peran masuk | Milik sendiri (`notifikasiUntukAktor`) | `POST { ids[] }` atau `{ semua: true }` | `400`, `401`, `403` asal asing | `ETag` + `304`; `private, no-cache` | Teruji unit (`tests/addendum.test.ts`); DB live **Belum diuji** |
| `/api/v1/leger` | `GET` | Leger nilai per kelas | `ADMIN`, `KEPALA_SEKOLAH`, `WALI_KELAS` | `WALI`: kelas binaan saja | Query `kelas?`, `periode?` | `401`, `403` (siswa/guru non-wali) | `ETag` + `304`; `private, no-cache` | Teruji unit (`tests/addendum.test.ts`); DB live **Belum diuji** |
| `/api/v1/rapor/cetak` | `GET` | Pratinjau JSON / unduh **DRAF PDF** rapor | `ADMIN`, `KEPALA_SEKOLAH`, `WALI_KELAS`, `SISWA` | `SISWA`: diri sendiri; `WALI`: kelas binaan | Query `siswaId?`, `periode?`, `format=json\|pdf` | `400`, `403`, `404`, `409` bila belum `TERBIT` | `private, no-store`, `nosniff` | Teruji unit (`%PDF-1.4`); format resmi sekolah **Menunggu keputusan** |

---

## 9. Keamanan, Privasi, dan Data

**Terverifikasi dari implementasi:**

- **Autentikasi tunggal:** 100% melalui SSO Humanis OIDC PKCE `S256` dengan verifikasi tanda tangan `RS256` via JWKS (`src/lib/oidc.ts`). Tidak ada form registrasi atau login password kedua.
- **Keamanan cookie sesi (`src/lib/session.ts`):** Cookie `eraport_session` bertanda tangan HMAC-SHA256, diverifikasi secara constant-time (`timingSafeEqual`), `HttpOnly`, `SameSite=Lax`, `Secure` pada HTTPS/produksi non-loopback, masa berlaku 3600 detik (60 menit). Produksi wajib `SESSION_SECRET` minimal 32 karakter (melempar error bila tidak memenuhi).
- **Perlindungan CSRF / Origin:** `isSameOriginRequest()` memeriksa header `Origin` atau `Referer` terhadap `APP_ORIGIN` untuk seluruh permintaan mutasi (`POST`, `PUT`, `PATCH`, `DELETE`). Permintaan tanpa `Origin` dan `Referer` ditolak `403`.
- **Otorisasi di server:** `aktorDariRequest()` memvalidasi ulang sesi, gerbang `ERAPORT_CR003_DISETUJUI`, serta membaca ulang penugasan guru/wali terbaru dari database pada tiap request. Isolasi kelas/mapel ditegakkan di `layanan.ts` (`cakupanAktor`, `dalamCakupan`, `tlDalamCakupan`).
- **Validasi unggahan foto profil (`src/lib/profile-photo.ts`):** Batas `1 MB` ditegakkan secara streaming (`readBodyLimited`), tipe berkas dibaca dari magic bytes (`JPG`, `PNG`, `WebP`), respons menyertakan `X-Content-Type-Options: nosniff` dan `Content-Security-Policy: default-src 'none'`.
- **Jejak audit:** Perubahan nilai dicatat di `RiwayatNilai`, tindak lanjut di `RiwayatTindakLanjut`, dan keputusan rapor di `FeedbackRapor`.
- **Privasi data siswa:** Landing publik tidak memuat data siswa. Klasemen tidak bersifat publik, tidak memakai foto wajah stok (hanya inisial), dan membatasi akun siswa dari daftar lengkap teman.
- **Perlindungan berkas sensitif:** `.gitignore` mengecualikan `.env*`, `*.sql`, `*.local.json`, `/impor/`, `*.dump`, dan `cadangan/`. Tidak ada kredensial atau data siswa dalam dokumen ini maupun di kode sumber.
- **Catatan keamanan aplikasi lama (`smktiaranusaapps/migration/security.md`):** Kredensial historis eRapor PHP lama (`.env` / dump SQL terdahulu) sebelumnya terdeteksi pada riwayat proyek lama; pemilik sekolah/IT tetap perlu memastikan rotasi kredensial terkait sudah dilakukan.

---

## 10. UI/UX, Pengujian, dan Rilis

### Halaman dan Komponen UI (`smktiaranusaapps/eraport-v2/src/app/`)

Terdapat **15 halaman App Router**:

- `/` — Landing publik (`GlazeLanding` + `IsiLanding`, komponen adaptasi `glaze-motion-landing.tsx` 21st.dev, ticker ekosistem 7 modul SMK Tiara Nusa One, tile kanvas lokal, fallback statis tanpa WebGL).
- `/dasbor` — Dasbor akademik adaptif peran.
- `/nilai` — Input nilai draf/final per mapel & kelas.
- `/rapor` — Kesiapan rapor kelas, pengajuan wali kelas, tinjauan Kepala Sekolah.
- `/bawah-ambang` — Daftar siswa di bawah KKM/KKTP & pembuatan tindak lanjut.
- `/ujian` — Pencatatan ketidakhadiran khusus ujian.
- `/tindak-lanjut` dan `/tindak-lanjut/[id]` — Daftar dan detail + riwayat tindak lanjut.
- `/klasemen` — `LeaderboardCard` (adaptasi `leaderboard-card.tsx` 21st.dev + `leaderboard-podium.tsx` & `leaderboard-rankings.tsx` buatan sendiri, locale `id-ID`, label `BELUM RESMI`, polling 15 detik).
- `/kalender` — Kalender akademik bulanan & daftar agenda (pengganti native `tear-off-calendar.tsx` yang belum diterima).
- `/saya` — Rapor & perkembangan nilai pribadi siswa.
- `/pengaturan/ambang` — Pengaturan KKM/KKTP per mapel periode aktif (Admin).
- `/feedback` — Komunikasi & feedback dua arah Guru/Wali Kelas <-> Kepala Sekolah (terkunci CR-003 untuk Kepala Sekolah).
- `/notifikasi` — Daftar notifikasi event-driven, filter belum dibaca, tombol tandai dibaca & tautan terkait.
- `/leger` — Leger nilai kelas (tabel desktop / kartu ponsel) dengan pratinjau & unduh PDF draf saat rapor `TERBIT`.

Pola kerangka bersama (`src/components/shell.tsx`): sidebar desktop sesuai izin, drawer di layar kecil, navigasi bawah bergaya Magic UI Dock (`src/components/ui/dock.tsx`, tanpa paket `motion`) di ponsel, serta menu akun kanan atas dengan kartu profil lanyard 3D (`src/components/kartu-lanyard.tsx`).

### Status Pengujian

| Pemeriksaan | Status | Bukti / Sumber | Keterangan |
|---|---|---|---|
| `prisma generate` di repo aktif | **PASS** | Verifikasi lokal sesi 20 Des 2026 | Prisma Client berhasil dibangkitkan. |
| `npm test` (59 pengujian unit, layanan, impor sintetis, SSO IdP tiruan, foto profil) | **PASS** (59/59) | Verifikasi lokal sesi 20 Des 2026 & `QA/log/uji-unit.txt` | Termasuk verifikasi `Max-Age=0` pada logout cookie & aturan domain. |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 galat) | Verifikasi lokal sesi 20 Des 2026 | Setelah perbaikan `oidc.ts` dan `tests/sso-api.test.ts`. |
| `npm run build` (`next build`) | **PASS** (28 route) | Verifikasi lokal sesi 20 Des 2026 | Build produksi lokal Next.js `16.4.6` lulus. |
| Uji browser harness responsif (15 halaman × 9 viewport: 320, 375, 390, 430, 768×1024, 1024×768, 1024×1366, 1280, 1440) | **PASS** (760/760) | `QA/log/uji-browser.txt`, `QA/harness/uji.mjs` (19 Des 2026) | Memakai fixture uji sintetis + harness API lokal, **bukan** browser produksi/DB live/SSO live. |
| ESLint terpisah | **BLOCKED** | `package.json` (`"lint": "tsc --noEmit -p tsconfig.json"`) | Belum ada konfigurasi ESLint terpisah. |
| Migrasi SQL PostgreSQL & uji `PrismaStore` live | **BLOCKED** | `prisma/migrations/` hanya berisi `migration_lock.toml` | Belum ada file `migration.sql` awal dan belum diuji ke PostgreSQL nyata. |
| Impor dump MySQL produksi nyata | **BLOCKED** | `LAPORAN.md` (baru pratinjau hitungan) | Belum pernah dieksekusi ke PostgreSQL sungguhan. |
| SSO OIDC end-to-end dengan Humanis live | **BLOCKED** | `tests/sso-api.test.ts` memakai IdP tiruan | Butuh deployment + `ERAPORT_APP_URL` di Humanis. |
| Sinkron foto profil live dua arah ke Humanis | **BLOCKED** | `sync-photo-humanis.ts` | Butuh `SERVICE_PRIVATE_KEY_PEM` produksi & uji live lintas server. |
| Animasi 3D WebGL landing (`three`/`rapier`/`gsap`) & ukuran bundle produksi di browser nyata | **BLOCKED** | `LAPORAN.md` (perkiraan: `three` ±600 KB, `rapier-compat` ±2 MB WASM, `gsap` ±70 KB) | Belum diukur di build browser produksi nyata. |
| Audit lisensi komponen 21st.dev (`glaze-motion-landing.tsx`, `leaderboard-card.tsx`) | **BLOCKED** | `LAPORAN.md` | Wajib dicek sebelum rilis publik. |
| Deployment Vercel / produksi eRapor | **BLOCKED** | Belum dideploy | Sengaja belum dideploy sampai blocker & keputusan sekolah selesai. |

### Kebutuhan Deployment & Environment Variable

**Belum diuji / belum dapat diverifikasi** pada produksi:

- **Di eRapor v2:** `DATABASE_URL`, `OIDC_ISSUER`, `OIDC_CLIENT_ID` (`eraport-app`), `OIDC_JWKS_URI` (opsional, default `${OIDC_ISSUER}/api/oidc/jwks`), `APP_ORIGIN`, `NEXT_PUBLIC_HUMANIS_URL`, `SESSION_SECRET` (minimal 32 karakter), `ERAPORT_CR003_DISETUJUI` (`1` **hanya** setelah CR-003 disetujui), `SERVICE_PRIVATE_KEY_PEM` dan `OIDC_SERVICE_AUDIENCE` (opsional, untuk sinkron foto profil ke Humanis).
- **Di Humanis Insight:** `ERAPORT_APP_URL` (origin produksi eRapor agar `<origin>/api/auth/callback` diizinkan dan kartu eRapor tampil aktif di launcher modul).

### Rencana Cutover & Rollback dari PHP Lama

**Usulan (belum diuji):**

1. Pertahankan `eraport.smktiaranusa.sch.id` (PHP lama) dalam kondisi aktif sebagai rollback hingga seluruh keputusan sekolah dan kriteria rilis di bawah terpenuhi.
2. Buat migrasi SQL awal Prisma, jalankan pada PostgreSQL staging/produksi, lalu jalankan `impor:eraport-lama -- --uji` dan verifikasi jumlah data (siswa, guru tanpa NIP, mapel wajib/pilihan, nilai `0.00 -> null`) bersama operator sekolah sebelum `--aktifkan`.
3. Lakukan uji SSO end-to-end dengan akun `GURU`, `BK`, dan (bila CR-003 disetujui) `ADMIN`/`KEPALA_SEKOLAH`/`SISWA`.
4. Jika ditemukan ketidaksesuaian nilai/akses saat cutover, arahkan kembali pengguna ke eRapor PHP lama tanpa mengubah data historis MySQL.

### Kriteria Rilis (Release Gate)

- Migrasi SQL awal dibuat dan `PrismaStore` teruji pada PostgreSQL sungguhan.
- Keputusan CR-003, cakupan BK, SOP rapor, PDF/TTD, rumus klasemen, mapel wajib/pilihan, KKM/KKTP resmi, dan kalender resmi sudah disahkan sekolah.
- SSO OIDC live dengan `eraport-app` dan sinkron foto profil (bila diaktifkan) lolos uji end-to-end.
- Audit lisensi komponen 21st.dev dan uji performa WebGL/bundle landing selesai.

---

## 11. Register Keputusan dan Konflik

| ID | Keputusan atau konflik | Status | Bukti/sumber | Dampak | Keputusan yang diperlukan |
|---|---|---|---|---|---|
| `DEC-01` | CR-003: Pembukaan akses `ADMIN`, `KEPALA_SEKOLAH`, dan `SISWA` ke modul `ERAPORT` | **Menunggu keputusan sekolah** | `eraport-v2/docs/CR-003-akses-eraport.md`; `Humanis-Insight/backend/src/domain/identity/module-access-matrix.ts:12-28` (20 Nov 2026) | Pengaturan ambang, tinjauan rapor Kepala Sekolah, dan halaman rapor siswa tidak dapat dibuka sebelum disetujui. | Persetujuan tertulis menambahkan `ERAPORT` ke `ADMIN`, `KEPALA_SEKOLAH`, `SISWA` di Humanis dan mengaktifkan `ERAPORT_CR003_DISETUJUI=1`. |
| `DEC-02` | Cakupan kewenangan peran `BK` | **Menunggu keputusan sekolah** | `eraport-v2/src/domain/akses.ts:84-132`; `CR-003-akses-eraport.md:21` | Saat ini `BK` baca saja seluruh sekolah dan dapat ditunjuk sebagai penanggung jawab tindak lanjut. | Apakah `BK` tetap baca saja, atau boleh membuat/memperbarui catatan tindak lanjut sendiri? |
| `DEC-03` | SOP alur persetujuan dan penerbitan rapor | **Menunggu keputusan sekolah** | `eraport-v2/src/domain/rapor.ts`; `CR-003-akses-eraport.md:24` | Mengatur penguncian nilai, wajib catatan revisi, serta hak terbit wali kelas. | Pengesahan urutan resmi `Guru finalisasi -> Wali ajukan -> Kepala Sekolah revisi/setujui -> Wali terbitkan -> Siswa lihat`. |
| `DEC-04` | Cetak/unduh PDF rapor dan tanda tangan digital (`eraport-signatures`) | **Konflik / Menunggu keputusan sekolah** | Tercantum di `migration/parity-matrix.md:92`, `02-master-prompt`, dan `Humanis-Insight/integration-checkpoint.md:24`; **tidak ada** di `eraport-v2/src/components/halaman/rapor.tsx` & `saya.tsx` | Jika wajib untuk rilis v2, perlu penambahan modul PDF, penyimpanan privat TTD, dan format resmi rapor. | Tentukan apakah cetak PDF & tanda tangan digital masuk rilis v2 atau ditunda ke Fase 2, serta format resmi rapornya. |
| `DEC-05` | Rincian komponen asesmen/penilaian vs satu `nilaiAkhir` | **Konflik / Menunggu keputusan sekolah** | `02-master-prompt` meminta komponen/asesmen; `eraport-v2/prisma/schema.prisma:168-179` hanya menyimpan satu `nilaiAkhir` | Mempengaruhi struktur DB, form input guru, dan laporan bawah ambang. | Tentukan apakah cukup `nilaiAkhir` per mapel/periode atau perlu pemecahan komponen asesmen (formatif/sumatif/tugas/PTS/PAS). |
| `DEC-06` | Pengesahan rumus klasemen (`RATA_WAJIB_V1`) & visibilitas podium 3 besar bagi siswa | **Menunggu keputusan sekolah** | `eraport-v2/src/domain/klasemen.ts`; `LAPORAN.md:17`; `CR-003-akses-eraport.md:22-23` | Selama belum disahkan, klasemen wajib tetap berlabel `BELUM RESMI`. | Sahkan rumus rata-rata mapel wajib final (tie `1, 1, 3`, hanya siswa aktif) dan pastikan siswa boleh melihat nama 3 besar atau hanya peringkat pribadi. |
| `DEC-07` | Pemetaan resmi mata pelajaran wajib dan pilihan | **Menunggu keputusan sekolah** | `eraport-v2/prisma/schema.prisma:118`; `src/lib/impor/eraport-lama.ts:12`; `LAPORAN.md:52` | Hasil impor menebak dari `kelompok_mapel` (`wajibTerkonfirmasi = false`), sehingga klasemen dapat keliru. | Verifikasi dan sahkan daftar mapel wajib vs pilihan per tingkat/jurusan. |
| `DEC-08` | Daftar ambang KKM/KKTP resmi per mapel dan periode | **Menunggu keputusan sekolah** | `eraport-v2/prisma/schema.prisma:154-166`; `LAPORAN.md:53` | Mapel tanpa ambang berstatus `AMBANG_BELUM_DITETAPKAN` dan tidak masuk daftar bawah ambang. | Tetapkan istilah resmi (`KKM` atau `KKTP`), besaran ambang per mapel/periode, dan dokumen dasar penetapannya (SK/notulen). |
| `DEC-09` | Sumber data dan pengelola kalender akademik resmi | **Menunggu keputusan sekolah** | `eraport-v2/src/domain/kalender.ts`; `LAPORAN.md:54` | Tabel `agenda_akademik` saat ini kosong karena belum ada sumber resmi. | Tentukan dokumen/SK kalender pendidikan resmi sekolah dan peran yang berwenang memasukkan/mengubah agenda. |
| `DEC-10` | Integrasi pengiriman ringkasan laporan/feedback eRapor ke portal Humanis Insight | **Menunggu keputusan sekolah** | Belum ada di kode `eraport-v2` (hanya `FeedbackRapor` lokal) | Mempengaruhi visibilitas pemantauan lintas bidang Kepala Sekolah di Humanis Insight. | Tentukan apakah eRapor perlu mengirim snapshot ringkasan ke Humanis atau cukup ditinjau langsung di aplikasi eRapor. |
| `BLK-01` | Migrasi SQL PostgreSQL belum tersedia & `PrismaStore` belum diuji live | **Belum diuji / Blocker teknis** | `eraport-v2/prisma/migrations/` (hanya `migration_lock.toml`); `README.md:16`; `package.json:12` | `prisma migrate deploy` tidak akan membuat tabel di PostgreSQL baru. | Buat migrasi SQL awal (termasuk keputusan apakah memakai FK SQL eksplisit) dan uji `PrismaStore` + skrip impor pada PostgreSQL nyata. |
| `CNF-01` | Status integrasi foto profil `eraport-v2` di Humanis tidak sinkron antar dokumen/snapshot | **Konflik dokumen vs kode aktif** | Repo aktif `Humanis-Insight/backend/src/domain/reporting/field-compliance.ts:280` **sudah** berisi `'eraport-v2': 'ERAPORT'`; snapshot `Humanis-Insight-2026-2027` belum; `README.md:84`, `LAPORAN.md:27`, `CR-003:30`, dan komentar `sync-photo-humanis.ts:25-26` masih menyebut belum ada | Membingungkan tim pengembang saat meninjau kesiapan sinkron foto. | Perbarui dokumen & komentar setelah review blueprint, dan uji sinkron foto profil end-to-end dengan kunci layanan produksi. |
| `CNF-02` | Konflik client ID OIDC, stack, ruang lingkup, dan duplikasi snapshot | **Konflik dokumen vs kode aktif** | `01-master-prompt:22` (`erapor-app`) vs Humanis & `eraport-v2` (`eraport-app`); `02-master-prompt:44` (PHP) vs `eraport-v2` (Next.js 16); `migration/parity-matrix.md:92` (absensi/PDF/TTD) vs `eraport-v2`; `smktiaranusaapps/eraport-v2` vs `smktiaranusaappsV2/eraport-v2` | Berisiko salah konfigurasi OIDC, salah ekspektasi fitur, dan mengedit salinan snapshot yang keliru. | Tetapkan `smktiaranusaapps/eraport-v2` & `Humanis-Insight` sebagai satu-satunya repo aktif, gunakan `eraport-app`, dan perbarui dokumen lama setelah blueprint disetujui. |
| `BLK-02` | Lisensi komponen 21st.dev & performa WebGL 3D landing | **Belum diuji / belum dapat diverifikasi** | `LAPORAN.md:45,56`; `assets/komponen-referensi/BELUM-DITERIMA.md` | Risiko kepatuhan lisensi dan ukuran bundle awal (±2 MB WASM Rapier jika dimuat di landing). | Verifikasi lisensi `glaze-motion-landing.tsx` & `leaderboard-card.tsx` sebelum rilis publik, serta ukur ukuran bundle & FPS pada browser nyata. |
| `BLK-03` | File asli `tear-off-calendar.tsx` belum pernah dikirim | **Belum dapat diverifikasi** | `assets/komponen-referensi/BELUM-DITERIMA.md:5`; `LAPORAN.md:57` | Kalender saat ini merupakan implementasi native tanpa pencocokan visual ke file asli. | Kirim file asli bila diperlukan penyesuaian, atau sahkan implementasi native `kalender.tsx` saat ini. |
