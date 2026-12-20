# eRapor v2 — SMK Tiara Nusa One

Aplikasi rapor berbasis Next.js 16 + TypeScript + Tailwind v4 (struktur shadcn). Pengganti eRapor PHP
(`eraport.smktiaranusa.sch.id`). PHP lama hanya dipakai sebagai acuan alur dan sumber impor data.

Lingkup: nilai, kesiapan dan pembagian rapor, siswa di bawah KKM/KKTP, catatan tidak ikut ujian, tindak lanjut,
klasemen akademik, kalender akademik, serta laporan dan feedback Kepala Sekolah. Presensi umum, guru piket, dan
sekretaris siswa tidak termasuk.

## Menjalankan

```bash
cp .env.example .env          # isi OIDC_ISSUER, SESSION_SECRET (>=32 karakter), DATABASE_URL
npm install
npm run db:generate
npm run db:migrate            # PostgreSQL baru khusus eRapor
npm run impor:eraport-lama -- /srv/rahasia/eraport_lama.sql --uji     # pratinjau, tidak menulis
npm run impor:eraport-lama -- /srv/rahasia/eraport_lama.sql --aktifkan
npm run dev                   # http://localhost:3304
npm test
```

Tanpa `DATABASE_URL`, aplikasi berjalan dengan penyimpanan kosong di memori (khusus pengembangan). Tidak ada
data contoh di aplikasi. Data untuk uji otomatis ada di `tests/fixtures/` dan tidak ikut dibundel.

## Masuk (SSO Humanis)

- Client di IdP Humanis bernama **`eraport-app`** (bukan `erapor-app`), redirect `http://localhost:3304/api/auth/callback`.
- Produksi: isi `ERAPORT_APP_URL` di Humanis dengan origin eRapor; Humanis lalu mengizinkan `<origin>/api/auth/callback`
  dan menampilkan eRapor sebagai "Aktif (SSO)" di peluncur modul.
- Alur: `/api/auth/login` (PKCE S256) → IdP → `/api/auth/callback` (verifikasi RS256 lewat JWKS, cek state dan nonce)
  → cookie sesi HttpOnly 60 menit. Keluar: `POST /api/auth/logout` lalu end-session Humanis.
- Tidak ada formulir kata sandi di eRapor.

## Akses per peran

Matriks Humanis saat ini memberi modul ERAPORT hanya kepada **GURU** dan **BK**, dengan catatan tertulis agar
Kepala Sekolah dan Admin tidak ditambahkan tanpa persetujuan sekolah. Karena itu:

| Peran | Halaman | Status masuk |
|---|---|---|
| Guru | Dasbor, input nilai, di bawah kriteria, catatan ujian, tindak lanjut | Aktif |
| Wali kelas (guru yang ditugaskan) | + kesiapan rapor kelas, ajukan/terbitkan, klasemen kelas | Aktif |
| BK | Dasbor, di bawah kriteria, catatan ujian, tindak lanjut (lihat saja) | Aktif |
| Admin | Dasbor sekolah, ambang ketuntasan, kesiapan rapor | Menunggu CR-003 |
| Kepala Sekolah | Dasbor capaian, tinjauan rapor (revisi/setujui), klasemen | Menunggu CR-003 |
| Siswa | Rapor saya (setelah terbit), klasemen (podium 3 besar + posisi sendiri), kalender | Menunggu CR-003 |

`ERAPORT_CR003_DISETUJUI=1` membuka tiga peran terakhir, **hanya** setelah sekolah menyetujui
[docs/CR-003-akses-eraport.md](docs/CR-003-akses-eraport.md) dan matriks Humanis diubah. Setiap rute API memeriksa
ulang peran dan cakupan data; menu yang disembunyikan bukan satu-satunya pengaman.

Penautan akun: guru dicocokkan lewat NIP/username Humanis, siswa lewat NIS (`studentId`). Tidak pernah lewat nama.

## Aturan yang dipakai

- **Ambang ketuntasan** per mapel per periode, istilah KKM atau KKTP sesuai sekolah, wajib mencantumkan dasar
  penetapan. Angka global lama (`sekolah.kkm_kktp`) tidak diimpor. Mapel tanpa ambang tidak dihitung.
- **Di bawah kriteria** hanya bila nilai akhir **final** dan ambang ada. Satu fungsi (`layanan.hitungBawahAmbang`)
  dipakai dasbor dan tabel.
- **Tidak ikut ujian** hanya bila dicatat guru pengampu. Nilai kosong tetap berstatus "belum ada nilai".
- **Tindak lanjut**: perlu ditinjau → dijadwalkan → berjalan → selesai/dibatalkan, dengan riwayat lengkap.
  Penanggung jawab harus guru pengampu atau wali kelas siswa. Tidak ada pesan otomatis ke siswa atau orang tua.
- **Klasemen (BELUM RESMI)**: rata-rata nilai akhir final mapel wajib, semua mapel wajib harus final, dibulatkan dua
  desimal, nilai sama peringkat sama (1, 1, 3), hanya siswa aktif. Dihitung ulang di server. Halaman memeriksa
  perubahan tiap 15 detik dengan ETag; jawaban 304 bila tidak berubah. Dua rumus lama PHP (jumlah nilai dan
  rata-rata dengan nilai kosong = 0) diganti fungsi ini.
- **Alur rapor**: guru menetapkan final → wali mengajukan → Kepala Sekolah minta revisi (wajib catatan) atau
  menyetujui → wali menerbitkan → siswa melihat. Nilai terkunci sejak diajukan.
- **Kalender**: id-ID, Asia/Jakarta, Senin di awal minggu, agenda hanya dari data kalender sekolah, tanpa
  tambah/hapus/pin catatan pribadi.

## Antarmuka

- Landing (`/`): adaptasi `glaze-motion-landing` (21st.dev). Animasi dipertahankan (loader, gantungan kunci 3D
  Three.js + Rapier, ticker yang dipercepat scroll, timeline, tile yang terbang ke kalimat). Charm diganti buku
  rapor, manik, medali, huruf A, dan pensil. Ticker memakai daftar modul ekosistem Humanis dengan E-Raport disorot.
  Video, font, dan aset CDN asli tidak dipakai. Paket 3D dimuat dinamis; tanpa WebGL atau saat "kurangi gerak"
  tampil versi statis.
- Klasemen: `components/ui/leaderboard-card.tsx` (adaptasi), `leaderboard-podium.tsx`, `leaderboard-rankings.tsx`
  (dibuat sendiri karena file aslinya tidak terkirim). Avatar hanya inisial.
- Profil kanan atas: avatar + titik online + menu akun + "Foto & kartu profil" dengan kartu lanyard 3D, komponen
  yang sama dengan PRESTA/RIASEC/SENTRA. Sinkron foto ke Humanis memakai service JWT subjek `eraport-v2`;
  **Humanis perlu menambahkan `eraport-v2` ke `SERVICE_SUBJECT_SOURCES`**, sebelum itu foto hanya tersimpan di eRapor.
- Ponsel: navigasi bawah bergaya Magic UI Dock (`components/ui/dock.tsx`, tanpa paket `motion`), 4 tujuan utama
  sesuai peran + "Lainnya".
- Tabel lengkap di desktop, kartu per siswa di ponsel.

## Struktur

```
src/domain/        aturan murni: akses, nilai/ambang, klasemen, ujian, tindak lanjut, rapor, kalender
src/lib/           layanan, sesi, OIDC, store (memory/prisma), impor dump lama, foto profil
src/app/api/       auth (login/callback/logout) dan v1 (ringkasan, nilai, bawah-ambang, ujian, tindak-lanjut, klasemen, kalender, rapor, ambang, saya, sesi, profil)
src/components/    shell, halaman per fitur, ui (shadcn-style), lanyard
prisma/            schema + migrasi PostgreSQL
tests/             uji unit, uji SSO/API (IdP tiruan), uji impor, fixtures/
```

`components/ui` adalah lokasi bawaan CLI shadcn (`components.json`). Komponen yang diimpor dengan
`@/components/ui/...` (leaderboard, glaze) bergantung pada jalur ini.

## Yang belum bisa dipastikan di lingkungan pembuatan

Registry npm diblokir saat pembuatan, jadi `npm install`, `next build`, migrasi ke PostgreSQL sungguhan, animasi 3D
(three/rapier/gsap), dan SSO ke Humanis asli belum dijalankan. Lihat LAPORAN.md di paket untuk daftar BLOCKED.
