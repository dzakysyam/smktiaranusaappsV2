# Spesifikasi PRESTA v2 — Presensi QR SMK Tiara Nusa One

Versi dokumen: 8 Desember 2026 · Status: siap UAT (data sintetis) · Pengganti: PRESTA PHP 1.5.2 (`presta.smktiaranusa.sch.id`)

Dokumen ini merangkum hasil inspeksi PRESTA lama (hanya lihat: desain, fitur, alur), keputusan desain versi baru, aturan akses, model data, alur, rumus, skenario UAT, dan pertanyaan yang masih perlu dijawab sekolah. Semua contoh di dokumen ini memakai data sintetis.

## 1. Ringkasan

| | PRESTA lama (PHP) | PRESTA v2 |
|---|---|---|
| Teknologi | PHP native + MySQL | Next.js 16 App Router + TypeScript, Prisma 6, PostgreSQL |
| Login | Username + sandi sendiri | SSO Humanis Insight (OIDC + PKCE). Tidak ada form sandi di PRESTA |
| Cara presensi | Sekretaris kelas mengisi daftar hadir, wali kelas memverifikasi, piket memfinalisasi | Siswa memindai kartu QR di titik piket (kamera HP/laptop atau pemindai USB). Alur sekretaris → wali → piket tetap ada untuk izin/sakit dan koreksi |
| Masuk/pulang | Satu status per hari | Satu catatan per siswa per tanggal dengan `jamMasuk` dan `jamPulang` terpisah |
| Terlambat | Status tersendiri | Atribut dari HADIR (menit terlambat tercatat) |
| Belum hadir | Langsung "Alfa" | "Belum Presensi" sampai piket memfinalisasi kelas, baru menjadi Tanpa Keterangan (TK) |
| Laporan | Excel | CSV (UTF-8 + BOM, pemisah `;`, aman dari injeksi rumus) + rekap bulanan otomatis ke Humanis |

## 2. Temuan audit PRESTA lama

| # | Temuan | Dampak | Penanganan di v2 |
|---|---|---|---|
| A1 | `admin/ubah_password` mengembalikan HTTP 500 | Admin tidak bisa ganti sandi | Sandi tidak lagi dikelola PRESTA; ganti sandi di Humanis |
| A2 | Tombol "Lihat Detail" di dasbor admin memakai `&kelas_id=` padahal rute membaca `&id=` | Klik dialihkan balik ke daftar presensi | Rute tipe aman `/kelas/[id]`, diuji otomatis |
| A3 | `pengaturan_presensi` menyusun SQL dengan interpolasi string | Celah injeksi SQL | Semua kueri lewat Prisma (parameterisasi), input divalidasi zod |
| A4 | Repo publik `pedroNCA/smktiaranusaapp` memuat `.env` (sandi DB, APP_KEY, SECRET_KEY), dump SQL berisi data pengguna/siswa, dan 17 gambar tanda tangan | Kebocoran data pribadi dan kredensial | Rekomendasi: jadikan repo privat, rotasi semua rahasia, hapus dari riwayat git. v2 menolak dump/`.env`/`*.local.json` lewat `.gitignore` |
| A5 | Akun GURU di dokumen akun memakai sandi sama dengan nama pengguna | Mudah ditebak | Wajib diganti saat login pertama di Humanis |
| A6 | (SPMB, dicatat untuk tahap berikutnya) `/student/profil/data-akun` dan `/student/profil/ganti-password` HTTP 500 | — | Ditangani saat migrasi SPMB |

## 3. Peran dan hak akses

Identitas dan peran dasar berasal dari Humanis (`roles`, `preferred_username`). Tugas khusus PRESTA (admin, piket, wali kelas, sekretaris) disimpan di PRESTA (tabel `Petugas` dan `Kelas.waliUsername`) karena berganti tiap tahun ajaran.

| Izin | Admin | Kepsek | BK | Piket | Wali kelas | Sekretaris | Guru |
|---|---|---|---|---|---|---|---|
| Lihat dasbor & kelas | semua | semua | semua | semua | semua kelas | kelasnya | semua |
| Pindai QR, catat manual, koreksi, finalisasi | ✓ | | | ✓ | | | |
| Ajukan izin/sakit | semua | | | semua | kelas binaan | kelasnya (menunggu wali) | |
| Verifikasi izin/sakit | semua | | | | kelas binaan | | |
| Cetak kartu QR | ✓ | | | | kelas binaan | | |
| Unduh laporan | semua | semua | semua | semua | kelas binaan | | |
| Kelola siswa, kartu, jadwal, libur, petugas | ✓ | | | | | | |

Akun SSO tanpa satu pun tugas di atas mendapat halaman 403 yang menjelaskan cara meminta akses ke admin PRESTA.

## 4. Model data (ringkas)

- `TahunAjaran`, `Kelas` (tingkat, jurusan, `waliUsername`), `Siswa` (NIS, NISN, kelas, aktif)
- `KartuQr` — token `TNP1-` + 22 karakter. Disimpan sebagai hash HMAC-SHA256 (untuk pencarian) dan sandi AES-256-GCM (untuk cetak ulang). Kartu bisa dinonaktifkan dan diterbitkan ulang
- `JadwalPresensi` per hari (bawaan Senin–Jumat: buka 06:00, batas masuk 07:00, pulang 14:00 / Jumat 11:30, tutup 17:00), `HariLibur`
- `Presensi` — unik per `(siswaId, tanggal)`; `tanggal` disimpan sebagai `YYYY-MM-DD` waktu WIB
- `FinalisasiKelas`, `Pengajuan` (izin/sakit, status menunggu/diverifikasi/ditolak), `JejakPresensi` (audit setiap perubahan), `LogPindai`, `Petugas`, `OutboxLaporan`, `ProfilePhoto`

## 5. Alur utama

1. **Pindai masuk** — piket membuka `/pindai`, memilih sesi Masuk. Kartu dipindai → server mencocokkan hash → catatan HADIR dengan `jamMasuk`; lewat batas masuk ditandai terlambat (menit dihitung). Sesi masuk buka dari jam buka sampai jam pulang; di luar itu ditolak dan piket diarahkan ke pencatatan manual. Kartu yang sama terbaca berulang dalam 2,5 detik diabaikan di perangkat; pindai ulang setelah tercatat ditampilkan "Sudah tercatat" tanpa mengubah data.
2. **Pindai pulang** — sesi Pulang mengisi `jamPulang` antara jam pulang dan jam tutup. Pulang tanpa pindai masuk tetap dicatat dengan catatan "Pulang tanpa pindai masuk" agar piket bisa meninjaunya (lihat pertanyaan terbuka no. 4). Hari libur, hari tanpa jadwal, siswa nonaktif, dan kartu nonaktif selalu ditolak.
3. **Izin/sakit** — sekretaris mengajukan (menunggu wali), wali/admin mengajukan (langsung terverifikasi). Wali dapat menolak dengan alasan.
4. **Finalisasi** — setelah batas masuk dan tanpa pengajuan menunggu, piket memfinalisasi kelas; siswa yang masih Belum Presensi menjadi TK. Finalisasi otomatis opsional lewat `PRESTA_FINALISASI_OTOMATIS` + cron.
5. **Koreksi** — piket/admin mengubah status dengan alasan wajib; tercatat di jejak audit.
6. **Laporan** — harian/mingguan/bulanan/rentang, unduh CSV. Rekap bulanan dikirim ke Humanis (`sourceSystem PRESTA`, `reportId presta-YYYY-MM`) lewat outbox dengan token layanan RS256.
7. **Pengingat** — banner pengingat laporan Humanis muncul untuk petugas bila laporan bulan berjalan belum dikirim.

## 6. Rumus

Tingkat kehadiran = Hadir ÷ (Hadir + Izin + Sakit + TK). Terlambat dihitung sebagai Hadir. Belum Presensi tidak masuk penyebut sampai difinalisasi. Hari libur dan akhir pekan tanpa jadwal tidak dihitung sebagai hari efektif.

## 7. Skenario UAT (otomatis, data sintetis)

Semua skenario di bawah dijalankan oleh `npm test` (22 uji unit/domain) dan harness Playwright (100 pemeriksaan, desktop 1440 px dan ponsel 390 px, lulus 3× berturut-turut).

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| U1 | Pindai kartu sah sebelum 07:00 | HADIR tepat waktu, kartu hasil hijau |
| U2 | Pindai setelah 07:00 | HADIR terlambat N menit, kartu oranye |
| U3 | QR bukan kartu PRESTA / kartu nonaktif | Ditolak, tidak ada catatan |
| U4 | Pindai ulang siswa yang sama | Ditolak "sudah tercatat" |
| U5 | Kamera ditolak browser | Pesan jelas + pilihan pemindai USB/ketik |
| U6 | Sekretaris ajukan sakit → wali verifikasi | Status SAKIT, jejak audit tercatat |
| U7 | Finalisasi sebelum 07:00 atau ada pengajuan menunggu | Ditolak dengan alasan |
| U8 | Finalisasi sah | Belum Presensi → TK |
| U9 | Guru mapel unduh laporan | 403 |
| U10 | Badan permintaan > 64 KB / beda origin | 400 / 403 |
| U11 | Semua halaman tiap peran di desktop & ponsel | Tanpa galat JS dan tanpa scroll horizontal |
| U12 | Unggah foto profil | Kartu lanyard berubah sebelum disimpan; tersimpan setelah Simpan |

## 8. Impor data PRESTA lama

`npm run impor:presta-lama -- --uji <dump.sql>` hanya menghitung (tidak menulis). Uji kering pada dump 22 September: 1 tahun ajaran, 12 kelas, 425 siswa aktif, 14 petugas, 14.598 presensi, 290 finalisasi, 36 akun lama yang perlu dibuat di Humanis (daftar ditulis ke `impor/akun-perlu-humanis.csv`, folder ini diabaikan git). Saat rilis, ekspor dump terbaru lalu jalankan tanpa `--uji`.

## 9. Pertanyaan terbuka untuk sekolah

1. Titik pindai: satu meja piket di gerbang, atau tiap kelas punya HP sekretaris? (memengaruhi siapa yang diberi tugas piket)
2. Jam finalisasi TK: manual oleh piket, atau otomatis pukul berapa?
3. Konfirmasi rumus tingkat kehadiran (apakah Terlambat dipisah di rapor sikap?)
4. Pulang tanpa pindai masuk: dicatat HADIR terlambat, atau perlu persetujuan piket?
5. Notifikasi orang tua (WhatsApp/penyedia apa), dan apakah ada portal orang tua/SIAKAD yang perlu disambungkan
6. Kebijakan cadangan basis data dan siapa penanggung jawabnya
7. Hosting DirectAdmin: HTTPS (wajib untuk kamera di browser) dan ketersediaan cron untuk `tugas:finalisasi` dan `tugas:kirim-laporan`

## 10. Peta jalan

- **Sekarang**: PRESTA v2 + SSO + QR + laporan Humanis + kartu lanyard profil
- **Berikutnya** (bertahap, diuji per situs): eRapor, RIASEC, SPMB ke Next.js + SSO
- **Backlog**: notifikasi orang tua, mode offline pemindai (antre lalu kirim), ekspor XLSX, dasbor tren per siswa untuk BK
