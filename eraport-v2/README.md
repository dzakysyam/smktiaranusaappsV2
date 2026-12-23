# eRapor v2 — SMK Tiara Nusa One

Aplikasi eRapor resmi SMK Tiara Nusa One berbasis Next.js 16 + TypeScript + Tailwind v4 (struktur shadcn). Terintegrasi SSO OIDC dengan **Humanis Insight** dan menggunakan database PostgreSQL khusus eRapor (terpisah dari database akun sekolah).

Lingkup: dasbor KPI & grafik akademik, input/finalisasi nilai per mapel, leger nilai & cetak PDF per mata pelajaran maupun per siswa, siswa di bawah KKM/KKTP, catatan tidak ikut ujian, tindak lanjut akademik, jadwal pelajaran (unggah guru & unduh PDF), feedback dua arah Guru–Kepala Sekolah, notifikasi real-time, klasemen akademik, dan kalender akademik.

## Menjalankan Lokal

```bash
cp .env.example .env          # isi OIDC_ISSUER, SESSION_SECRET (>=32 karakter), DATABASE_URL
npm install
npm run db:generate
npx prisma db push            # sinkronisasi skema PostgreSQL khusus eRapor
npm run impor:eraport-lama -- /srv/rahasia/eraport_lama.sql --uji     # pratinjau tanpa menulis
npm run impor:eraport-lama -- /srv/rahasia/eraport_lama.sql --aktifkan
npm run dev                   # http://localhost:3304
npm test
```

### Riwayat kelas untuk rapor terbit

Penerbitan baru menyimpan keanggotaan siswa per periode dalam tabel
`anggota_rapor` bersama status penerbitan. Sebelum memperbarui instalasi lama,
cadangkan basis data dan uji penambahan tabel pada salinan terpisah. Perbarui
skema Prisma dan buat ulang klien sesuai langkah di atas. Setelah tabel tersedia,
jalankan `scripts/pulihkan-anggota-rapor.sql` pada skema eRapor yang sesuai.
Skrip hanya memasangkan riwayat terbit dan notifikasi siswa yang menunjuk satu
kelas. Menjalankannya kembali tidak menimpa data yang sudah diverifikasi.

Bandingkan hasil dengan daftar kelas asli sebelum membuka akses ke arsip.
Untuk siswa tanpa bukti atau dengan dua kelas berbeda pada satu periode,
validasi kelas dari arsip sekolah sebelum mengisi tabel. Rapor periode tidak
aktif tanpa kelas yang terkonfirmasi tidak ditampilkan atau dicetak.
Kelas, mata pelajaran, dan nilai per periode tetap perlu dipertahankan.

Untuk pengembangan lokal dengan data uji non-produksi:

```bash
npm run seed:uji
npm run seed:uji:reset
```

Tanpa `DATABASE_URL` di pengembangan lokal, penyimpanan memakai memori kosong (tanpa data contoh produksi).

## Masuk (SSO Humanis) & Keamanan

- Client OIDC di IdP Humanis bernama **`eraport-app`**, redirect `/api/auth/callback` (PKCE S256, verifikasi RS256 lewat JWKS, pengecekan `state` & `nonce`, cookie sesi `HttpOnly`).
- Foto profil & kartu lanyard 3D tersinkron dua arah dengan Humanis Insight melalui endpoint terproteksi JWT layanan (`SERVICE_PRIVATE_KEY_PEM`, subjek `eraport-v2`).
- Penautan akun: guru/staf dicocokkan lewat NIP/username Humanis, siswa lewat NIS (`studentId`), tidak pernah lewat nama.
- Pemeriksaan peran dan cakupan data dijalankan ulang pada setiap route API (`/api/v1/*`).

## Akses per Peran (CR-003)

| Peran | Fitur Utama | Status |
|---|---|---|
| Kepala Sekolah | Dasbor KPI & grafik monitoring, tinjauan kesiapan rapor (revisi/setujui), leger nilai & PDF per mapel, jadwal pelajaran, feedback dua arah, klasemen, kalender | Aktif (monitoring CR-003) |
| Guru & Wali Kelas | Input & finalisasi nilai, pengajuan/penerbitan rapor (wali kelas), unggah jadwal pelajaran (form/CSV) & unduh PDF, catatan ujian, tindak lanjut, feedback | Aktif |
| BK | Dasbor ringkas, daftar bawah ambang, catatan ujian, tindak lanjut, jadwal pelajaran (lihat saja) | Aktif |
| Admin | Ambang ketuntasan KKM/KKTP, pengelolaan rapor penuh | Menunggu CR-003 penuh (`ERAPORT_CR003_DISETUJUI=1`) |
| Siswa | Dasbor siswa (`/saya`): grafik nilai per mapel & tren semester, tabel nilai rapor & unduh PDF, tabel jadwal pelajaran kelas & unduh PDF, klasemen podium, kalender | Menunggu CR-003 penuh (`ERAPORT_CR003_DISETUJUI=1`) |

## Fitur Utama Terbaru

- **Landing Page (`/`):** adaptasi `glaze-motion-landing` (Three.js + Rapier gantungan kunci 3D interaktif buku rapor, medali, huruf A, pensil), marquee ekosistem SMK Tiara Nusa One, timeline semester, FAQ, dan floating bottom dock responsif untuk mobile/tablet/desktop.
- **Dasbor Monitoring & Siswa (`/dasbor`, `/saya`):**
  - 4 kartu KPI + grafik tren rata-rata nilai lintas periode, distribusi nilai, kesiapan rapor per kelas, dan status siswa.
  - Dasbor siswa (`/saya`) menampilkan grafik nilai per mata pelajaran vs ambang, grafik perkembangan rata-rata semester, tabel nilai rapor, dan tabel jadwal pelajaran kelas dengan ekspor PDF.
- **Jadwal Pelajaran (`/jadwal`):** guru/wali kelas/admin dapat menambahkan baris jadwal secara manual atau mengimpor CSV terstruktur; siswa dan seluruh peran dapat memfilter kelas serta mengunduh PDF.
- **Leger & Cetak PDF (`/leger`):** ekspor PDF rapor per siswa (setelah status `TERBIT`) maupun **Unduh PDF per mata pelajaran**.
- **Tema & Notifikasi:** tombol transisi mode gelap/terang (`AnimatedThemeToggler` View Transition API) khusus dashboard + popup pengingat pelaporan bergaya frosted glass dari sumber `/api/v1/notifikasi`.

## Struktur Direktori

```
src/domain/        aturan murni: akses, nilai/ambang, klasemen, ujian, tindak lanjut, rapor, feedback, notifikasi, kalender
src/lib/           layanan, sesi, OIDC, store (memory/prisma), sinkron foto Humanis, impor dump lama
src/app/api/       auth (login/callback/logout) dan v1 (ringkasan, nilai, jadwal, leger, rapor, feedback, notifikasi, profil, saya, dll.)
src/components/    shell (sidebar collapsible & mobile dock), halaman per fitur, ui (shadcn-style), lanyard 3D
prisma/            schema PostgreSQL khusus eRapor (`eraport-smktn-db`)
tests/             66+ uji otomatis (unit, RBAC/SSO/OIDC, CSRF, leger PDF, feedback, notifikasi, data uji)
```
