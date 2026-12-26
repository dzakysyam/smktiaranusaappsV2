# Tracer Study - SMK Tiara Nusa One

Aplikasi operasional pelacakan lulusan (Tracer Study) SMK Tiara Nusa One. Data individu alumni dikelola di aplikasi ini; Humanis Insight hanya menerima statistik agregat.

## Fitur Utama

- **Impor Lulusan Resmi Ber-ID Stabil:** Alumni diidentifikasi dengan `alumniId` unik (bukan nama), sehingga alumni dengan nama sama tidak pernah tertukar atau saling menimpa.
- **Tautan Pembaruan Singkat Ramah HP (`/update/[token]`):** Alumni memperbarui status kegiatan (Bekerja, Kuliah, Berwirausaha, Kombinasi, Menyatakan belum bekerja & belum kuliah, atau Belum diketahui) disertai persetujuan penggunaan data.
- **Verifikasi & Riwayat Perubahan:** Memisahkan status *Terverifikasi*, *Belum Terverifikasi* (respons baru / kandidat usulan), dan *Belum Diketahui* (tidak pernah mencampur belum merespons dengan belum bekerja).
- **Penilaian Kesesuaian Jurusan:** 4 kategori baku (`Sesuai`, `Cukup terkait`, `Tidak sesuai`, `Belum dapat dinilai`) lengkap dengan alasan yang dapat dikoreksi petugas.
- **Dashboard Agregat & Ekspor ke Humanis:** Statistik per angkatan & jurusan dengan pembagi persentase tertulis jelas, plus integrasi pengiriman ringkasan agregat (tanpa PII individu) ke Humanis Insight.

## Cara Menjalankan

```powershell
cd tracer-study
npm install
npm run dev
```

Buka `http://localhost:3200` di browser.

Masuk hanya lewat SSO Humanis Insight (`OIDC_ISSUER`, `OIDC_CLIENT_ID`). Akses cepat per peran (Mode Demo) sudah dihapus dan `POST /api/v1/auth/session` menjawab `410`.

**Penting sebelum produksi:** konfigurasi `DATABASE_URL` PostgreSQL wajib tersedia di Vercel. Data alumni, token pembaruan, verifikasi, dan log pengiriman laporan disimpan pada skema `tracer` (`alumni_records` dan `report_push_logs`) serta dibaca ulang pada setiap permintaan. Akun database memerlukan hak `USAGE` pada skema dan hak `SELECT`, `INSERT`, `UPDATE` pada tabel; pembuatan pertama tabel harus dijalankan oleh akun yang memiliki hak `CREATE`. Tanpa URL database, aplikasi produksi menolak permintaan alih-alih menyimpan data sementara. Data lama yang hanya pernah berada di memori proses tidak dapat dipulihkan dari source; impor ulang berkas lulusan resmi bila perlu. Foto profil masih disimpan di memori proses (`profile-photo.ts`) dan belum persisten.

## Pengujian

```powershell
npm run lint
npm run typecheck
npm test
```
