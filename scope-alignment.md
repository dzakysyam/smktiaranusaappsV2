# Penyelarasan Scope Humanis Insight

## Keputusan Resmi Sekolah (2 Desember 2026) - APP TIARA NUSA TATA USAHA
- Sumber tertinggi terbaru dari SMK Tiara Nusa menetapkan kebutuhan inti SENTRA Tata Usaha pada dua peran operasional (**Kepala TU** dan **Staff TU**) dengan pemantauan Kepala Sekolah via Humanis (mode hanya baca di SENTRA).
- Jenis pembiayaan resmi dibatasi menjadi tiga kategori: **Pangkal** (saat kelas 10, boleh dicicil), **SPP** (bulanan Juli sampai Juni setiap kelas), dan **Kegiatan** (tahunan kelas 10 sampai 12, boleh dicicil). Tagihan `SPMB` lama dipetakan ke `PANGKAL` dan `TAHUNAN` ke `KEGIATAN` tanpa merusak data.
- **Perubahan scope data murid**: rencana sebelumnya mengandalkan `studentRef` opaque tanpa biodata; kini SENTRA mengelola **data murid (CRUD)** secara langsung (NIS unik, nama, angkatan, jurusan TJKT/MPLB, tingkat 10-12, rombel, status AKTIF/LULUS/KELUAR/PINDAH, dengan `studentRef` tetap disimpan opsional untuk sinkronisasi SPMB/eRaport).
- **Perubahan alur pembayaran**: alur sebelumnya mensyaratkan status `PENDING` lalu verifikasi sebelum mengurangi sisa; sekolah menetapkan pembayaran yang diinput Staff TU **langsung mengurangi tunggakan** (`DITERIMA`), sedangkan Kepala TU berwenang meninjau pembayaran hari ini serta membatalkan (`VOID`/`DIBATALKAN`) dengan alasan wajib dan audit. Tunggakan kelas 10 hingga 12 tetap tersimpan sampai dibayar (termasuk murid berstatus `LULUS`).
- **Scope ditunda (menunggu konfirmasi sekolah)**: BKU, pengeluaran, tutup buku, BOSP, surat masuk beserta disposisi, kepegawaian, dan layanan administrasi siswa tidak dikerjakan pada Sesi 3.
- Nama jurusan mengikuti kop resmi sekolah: **TJKT** (Teknik Jaringan Komputer dan Telekomunikasi) dan **MPLB** (Manajemen Perkantoran dan Layanan Bisnis), bukan nama lama "TKJ dan Manajemen" di SRS awal.

## Arahan terbaru dan konflik terbuka
Instruksi produk terbaru menegaskan P1 Humanis Insight, P2 Tracer Study sebagai aplikasi bidang tersendiri, P3 SENTRA/TU dengan fokus pertama keuangan siswa. Pemilik proyek boleh mengerjakan irisan TU untuk menyiapkan integrasi, tanpa menaikkan prioritas sekolah. Humanis hanya portal akses, identitas dan hak akses, monitoring metadata laporan, keputusan dan feedback; data operasional, transaksi, arsip, data alumni, dan laporan resmi tetap di aplikasi sumber.

Konflik eksplisit: Proposal Revisi v1.1 mengecualikan pembayaran, sementara instruksi terbaru meminta keuangan siswa di TU. SRS v1.0 mengusulkan pembayaran di platform pusat; instruksi terbaru menetapkan SENTRA sebagai pemilik tagihan dan pembayaran. Rencana Release 2 di bawah menaruh Keuangan Terpadu sebelum Tracer, dan Release 3 menaruh TU setelahnya; keduanya bukan lagi urutan pengerjaan. Dokumen Proposal dan SRS asli tidak ditemukan di kedua working tree, sehingga perbandingan ini bersumber ringkasan repo dan harus divalidasi dengan dokumen asli saat tersedia.

## Kesimpulan

Dokumen kerja lama yang mengikuti Proposal v1.1 mengeluarkan pembayaran, siswa, dan modul sekolah terpadu dari scope. Catatan sekolah tanggal 7 November 2026 kemudian menempatkan Humanis Insight, Tracer Study, dan laporan keuangan TU sebagai prioritas. Pemilik proyek juga menyatakan role Siswa akan ditambahkan dan sembilan modul terhubung ke dashboard Kepala Sekolah.

Karena itu, baseline lama sudah tidak cukup untuk development. Permintaan terbaru harus dicatat sebagai perubahan scope dan dicocokkan dengan PRD/SRS final sebelum implementasi produksi. Paket ini menuliskan kebutuhan terbaru dengan label terbuka agar agent tidak mengarang rincian yang belum disepakati.

## Perbandingan sumber

| Sumber | Isi utama | Implikasi |
| --- | --- | --- |
| SRS Kelompok 1 v1.0, 25 Oktober 2026 | Situs publik, kinerja guru, dashboard, akun Siswa/Orang Tua dan Bendahara/TU, pembayaran | Dokumen requirement awal; masih memuat asumsi dan TBD |
| Proposal Revisi v1.1, 2 November 2026 | Portal internal dengan Guru, Kepala Sekolah, Admin; pembayaran dikecualikan | Scope proposal lebih sempit dari SRS |
| Catatan pertemuan sekolah, 7 November 2026 | Prioritas Humanis Insight, Tracer Study, Tata Usaha terutama laporan keuangan; per siswa dan bulanan/semester | Permintaan terbaru yang membuka kembali kebutuhan Tracer dan laporan keuangan |
| Klarifikasi pemilik proyek, 16 November 2026 | Role Siswa akan ada; sembilan modul memberi laporan ke Humanis Insight | Tambahan scope dan prinsip integrasi |
| DESIGN.md v2.1 dan Stitch | Release 1 sampai 3 penuh, Release 4 placeholder; 10 modul dan pengalaman dashboard pusat | Acuan visual, interaksi, dan desain, mengikuti PRD jika bertentangan |
| Repository smktiaranusaapp | Beberapa aplikasi lama dengan database dan login berbeda | Referensi proses, bukan bukti bahwa SSO atau integrasi pusat sudah ada |

## Rencana cakupan sementara

### Release 1

- Login dan RBAC pusat.
- Dashboard Kepala Sekolah sebagai pusat monitoring.
- Humanis Insight untuk penilaian kinerja guru.
- Ringkasan status dari modul yang telah memiliki data dan kontrak integrasi.
- Pusat laporan dan pengumuman internal sesuai izin.

### Release 2 (acuan desain lama, bukan urutan pengembangan)

- Tracer Study di aplikasi bidang tersendiri, dengan privasi responden dan definisi persentase yang disepakati. Prioritas P2.
- Ringkasan keuangan siswa berasal dari SENTRA; Humanis tidak menyimpan transaksi. Prioritas P3.

### Release 3 (acuan desain lama, bukan urutan pengembangan)

- Tata Usaha untuk keuangan siswa dikerjakan pada P3, bukan menunggu modul lain di Release 3; surat masuk, disposisi, arsip menyusul. Kurikulum, Sarana dan Prasarana, serta Humas tetap menunggu scope.
- Urutan pengerjaan dapat berubah mengikuti prioritas sekolah yang sudah disepakati.

### Release 4

- Akademik, Kesiswaan, Absensi, Perpustakaan hanya tampil sebagai placeholder “Segera Hadir” sesuai prototipe.
- Dashboard pusat boleh menampilkan status modul, tetapi tidak boleh menampilkan metrik palsu.

## Perubahan yang wajib disetujui

1. Revisi Proposal/SRS yang mencatat Tracer Study dan laporan keuangan per siswa.
2. Nama dan pemilik sembilan modul yang mengirim laporan. Dugaan sementara: Humas/website publik berada di luar sembilan domain pelaporan.
3. Apakah role Siswa hanya untuk melihat profil dan tagihan sendiri, atau juga mengirim bukti pembayaran.
4. Apakah pembayaran dicatat petugas, diimpor, atau menerima unggahan bukti. SRS mengusulkan transfer manual, tetapi Proposal mengecualikan fitur pembayaran.
5. Formula laporan keuangan, termasuk pembagi persentase dan aturan pembayaran sebagian.
6. Sumber data jumlah lulusan tiap angkatan dan proses deduplikasi respons Tracer Study.
7. Apakah website publik lama diganti. Proposal v1.1 dan SRS v1.0 memberikan gambaran yang berbeda.
8. Detail ekspor PowerPoint, termasuk apakah hanya ringkasan Kepala Sekolah dan siapa yang boleh mengunduh.

## Aturan integrasi

- Modul sumber tetap menjadi pemilik data operasionalnya.
- Dashboard pusat menerima ringkasan, bukan salinan bebas seluruh tabel pribadi.
- Setiap ringkasan memiliki periode, sumber, waktu pembaruan, status, dan definisi metrik.
- Kegagalan satu modul tidak boleh membuat data modul lain hilang.
- Data kosong, stale, atau belum terhubung tampil dengan status yang jujur.
- Pengguna yang mengklik detail tetap melewati pemeriksaan RBAC pada backend.
