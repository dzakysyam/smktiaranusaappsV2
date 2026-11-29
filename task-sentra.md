Kamu adalah senior product designer dan senior full-stack engineer untuk ekosistem aplikasi SMK Tiara Nusa One.

REPOSITORY
1. Aplikasi bidang:
   https://github.com/dzakysyam/smktiaranusaappsV2.git
2. Portal Humanis Insight:
   https://github.com/dzakysyam/Humanis-Insight-2026-2027.git

Saya melampirkan dua video dan satu ZIP referensi desain. Audit repository dan lampiran tersebut, lalu tingkatkan desain serta pengalaman pengguna aplikasi bidang secara bertahap. Hasilnya harus responsif, konsisten dengan identitas SMK Tiara Nusa One, menggunakan prinsip Ponytail code, dan memiliki rancangan integrasi yang benar dengan SSO Humanis Insight.

TUJUAN UTAMA
- Tingkatkan UI/UX aplikasi bidang yang benar-benar sudah ada di branch kerja.
- Pastikan alur desktop, tablet, dan ponsel nyaman digunakan.
- Pertahankan fungsi, rute, data, dan keputusan desain yang sudah baik.
- Siapkan integrasi menuju Humanis Insight tanpa berpura-pura bahwa SSO lintas aplikasi sudah aktif.
- Implementasikan perubahan kode yang konkret, bukan hanya memberi saran atau mockup.

SUMBER ACUAN DAN CARA AUDIT
Sebelum mengedit, baca AGENTS.md, README.md, source-of-truth.md, PRD, dokumen desain, matriks role, dokumen integrasi, dan kode yang relevan di kedua repository. Baca secukupnya sesuai alur yang dikerjakan. Proposal, SRS, serta keputusan terbaru pemilik proyek dan sekolah menjadi acuan bila tersedia.

Jangan menganggap fitur dalam proposal, desain, atau video sudah tersedia di kode. Untuk setiap temuan, bedakan:
- Sudah ada di implementasi.
- Sedang dibangun.
- Rencana integrasi.
- Menunggu keputusan atau konfigurasi sekolah.

Bila sumber saling bertentangan, tunjukkan perbedaannya. Jangan diam-diam mengambil asumsi yang mengubah hak akses, transaksi, atau status laporan.

KONTEKS PRODUK
Humanis Insight adalah portal akses dan pusat monitoring Kepala Sekolah. Aplikasi bidang tetap menjadi tempat petugas bekerja serta pemilik data operasional, transaksi, dan laporan resminya. Humanis menampilkan ringkasan, status, dan alur review yang diizinkan.

Prioritas sekolah yang tercatat adalah Humanis Insight, Tracer Study, lalu Tata Usaha, terutama laporan keuangan siswa. SENTRA berada di direktori sentra-tu/ pada repository aplikasi bidang. Audit struktur branch saat ini sebelum menentukan cakupan; jangan menyebut modul yang belum ada sebagai fitur aktif.

REFERENSI VIDEO PERTAMA: RESPONSIVITAS HALAMAN MASUK
Ambil prinsip komposisi dan responsivitas dari perubahan tampilan login dalam video:
- Pada desktop, identitas aplikasi dan penjelasan akses terlihat jelas, berdampingan dengan kartu aksi masuk.
- Pada tablet, proporsi dan jarak menyesuaikan lebar layar.
- Pada ponsel, konten tersusun vertikal, teks terbaca, dan aksi utama cepat ditemukan tanpa overflow atau scroll yang tidak perlu.
- Perpindahan menuju halaman berikutnya terasa jelas dan tidak membingungkan.

PENTING: kolom nama pengguna dan kata sandi pada halaman masuk SENTRA memang sengaja disabled. Pertahankan perilaku tersebut. Halaman SENTRA merupakan gerbang menuju autentikasi terpusat, bukan form login lokal.

Jangan mengaktifkan kolom disabled, menambahkan validasi email/password lokal, mengirim password ke Humanis, atau membuat login palsu demi meniru video. Jangan menampilkan animasi “login berhasil” bila SSO belum bekerja. Jika tampilan input disabled membingungkan, kamu boleh menyederhanakan presentasinya menjadi penjelasan akses dan satu tombol “Lanjutkan lewat SSO”, dengan tetap mempertahankan perilaku autentikasi yang sebenarnya.

Gunakan video sebagai acuan layout dan pengalaman responsif. Jangan menyalin merek, warna, teks, maupun dashboard contoh di dalamnya.

REFERENSI VIDEO KEDUA: KUALITAS DETAIL UI
Terapkan lima prinsip berikut secara selektif:
1. Gerak natural: transisi singkat yang membantu orientasi saat berpindah halaman, tab, filter, atau state.
2. Kedalaman: ruang, border, dan bayangan halus untuk membedakan hirarki panel.
3. Tipografi: perbedaan yang jelas antara judul, informasi penting, label, dan isi.
4. Respons instan: loading, berhasil, gagal, dan status sinkronisasi langsung terlihat setelah aksi.
5. Infografik: grafik dan angka laporan mudah dipahami beserta periode, satuan, sumber, dan waktu pembaruan.

Jangan membuat seluruh halaman terus bergerak. Prioritaskan performa, keterbacaan, aksesibilitas, dan prefers-reduced-motion.

REFERENSI TAMBAHAN DARI ZIP
ZIP berisi daftar website serta tools desain. Perlakukan sebagai katalog referensi, bukan desain yang harus disalin atau daftar dependensi wajib.

Pilih seperlunya:
- Mobbin untuk mempelajari alur aplikasi nyata: dashboard, navigasi mobile, tabel, filter, form, empty state, dan feedback aksi.
- SiteInspire atau Land-book untuk inspirasi komposisi beranda publik dan pemakaian ruang.
- Penpot atau Figma untuk menyusun token, komponen, dan rancangan responsif bila diperlukan.
- Phosphor Icons sebagai kandidat keluarga ikon yang konsisten, setelah memeriksa ikon yang sudah dipakai.
- Google Fonts untuk penggunaan Plus Jakarta Sans sesuai design system, bukan untuk mengganti font secara acak.
- LottieFiles atau Rive hanya jika interaksi benar-benar membutuhkan animasi khusus. Untuk feedback sederhana, utamakan CSS yang ringan.
- Foto sekolah dan aset resmi yang tersedia lebih relevan daripada gambar stok generik. Periksa hak penggunaan aset.

Untuk setiap referensi yang dipilih, jelaskan layar yang dipengaruhi, prinsip yang diambil, alasan kesesuaiannya dengan pekerjaan sekolah, dan penerapannya dalam design system. Jangan menyalin satu layar referensi secara utuh.

IDENTITAS VISUAL
Gunakan design.md Humanis Insight dan desain aplikasi bidang yang sudah ada sebagai dasar. Pertahankan identitas sekolah: navy, cream, aksen oranye secara selektif, permukaan yang bersih, serta Plus Jakarta Sans bila sesuai implementasi. Simpan warna, jarak, radius, bayangan, dan tipografi sebagai token terpusat.

Aplikasi bidang boleh punya penekanan identitas masing-masing, tetapi harus terasa sebagai satu keluarga produk. Hindari dashboard SaaS generik, kartu yang terlalu padat, gradient berlebihan, efek kaca di semua komponen, ikon campur aduk, serta angka demo yang terlihat seperti data sekolah nyata.

Seluruh antarmuka berbahasa Indonesia yang mudah dipahami petugas. Angka contoh diberi label “Mode Demo” atau “Data Demo”. Bila sumber belum mengirim data, tampilkan “Belum tersedia” beserta nama sumbernya; jangan otomatis menampilkan nol.

LAYAR DAN ALUR YANG DIAUDIT
Periksa beranda, halaman masuk, app shell, navigasi, dashboard, tabel, formulir, detail, laporan, serta state yang benar-benar ada dalam repository. Pilih satu alur pengguna paling berdampak untuk dikerjakan secara utuh terlebih dahulu.

Untuk dashboard:
- Utamakan pekerjaan yang memerlukan tindakan, status laporan, periode, sumber data, waktu pembaruan, serta status integrasi.
- Grafik memiliki judul, satuan, legenda bila perlu, konteks periode, dan alternatif teks.
- Jangan menampilkan klaim real-time atau sinkron otomatis jika belum dibuat dan diverifikasi.

Untuk tabel dan formulir:
- Sediakan loading, data tersedia, kosong, gagal memuat, akses ditolak, dan data usang bila relevan.
- Tampilkan error dekat bagian yang bermasalah dan beri langkah berikutnya yang jelas.
- Gunakan filter yang relevan, status dengan teks dan warna, serta aksi yang menyatakan hasilnya.
- Pada ponsel, tentukan apakah tabel lebih tepat menjadi kartu, kolom prioritas, atau scroll horizontal yang jelas petunjuknya.

Untuk navigasi:
- Ikuti role dan struktur menu yang telah diputuskan dalam design system.
- Modul hanya ditampilkan jika pengguna berhak mengaksesnya.
- Bila bottom navigation cocok untuk ponsel, batasi pada 3–5 tujuan terpenting sesuai role.
- Jangan menyamakan akses melihat modul dengan izin mengubah data atau menyetujui laporan.

RESPONSIF DAN AKSESIBILITAS
Periksa setidaknya lebar sekitar 360 px, 390 px, 768 px, 1280 px, dan 1440 px. Jangan sekadar mengecilkan layout desktop. Susun ulang hirarki informasi, navigasi, tabel, filter, modal, dan form sesuai ruang.

Pastikan tidak ada overflow horizontal yang tidak disengaja, teks terpotong, aksi tertutup keyboard ponsel, atau informasi penting tersembunyi. Sediakan navigasi keyboard, focus yang jelas, label form, target sentuh yang layak, kontras teks, dan pengumuman status penting untuk pembaca layar.

INTEGRASI HUMANIS INSIGHT DAN SSO
Audit implementasi sebenarnya sebelum membuat klaim. Dokumentasi saat ini menyebut Humanis Insight memakai SSO internal dengan cookie aplikasinya sendiri, sementara SENTRA menyiapkan klien OIDC. Cookie Humanis tidak otomatis berlaku lintas aplikasi, dan halaman login Humanis bukan OIDC issuer.

Jangan menyalin cookie antaraplikasi, mengirim password dari SENTRA ke Humanis, memasukkan token ke URL, atau mengarahkan OIDC_ISSUER ke halaman /masuk Humanis. Jangan mengganti autentikasi yang ada dengan simulasi yang terlihat seperti produksi.

Siapkan rancangan dan implementasi bertahap untuk:
1. Membuka aplikasi bidang dari Portal Modul Humanis sesuai izin.
2. Membuka URL aplikasi bidang secara langsung.
3. Mengalihkan pengguna yang belum masuk ke penyedia identitas yang benar.
4. Mengembalikan pengguna ke path internal semula secara aman setelah autentikasi.
5. Menolak akses jika role atau penugasan modul tidak sesuai.
6. Menangani sesi kedaluwarsa dan logout.
7. Memetakan role pusat ke izin aplikasi bidang tanpa mempercayai role yang dikirim browser.

Jelaskan pilihan penyedia identitas OIDC bersama serta kebutuhan issuer, client, redirect URI, domain, pemetaan role, dan pengujian lintas aplikasi. Bedakan kode yang siap diintegrasikan dari integrasi yang benar-benar sudah aktif.

Otorisasi wajib diperiksa di backend pada halaman privat, API, record, mutasi, file, dan ekspor. Menyembunyikan menu tidak cukup. Role Siswa hanya boleh mengakses data miliknya sendiri sesuai scope yang telah disahkan.

PERTUKARAN DATA DAN LAPORAN
Aplikasi bidang mengirim ringkasan dan status minimum yang diperlukan dashboard Humanis. Data operasional dan laporan resmi tetap berada di aplikasi sumber.

Untuk review laporan oleh Kepala Sekolah, gunakan identitas laporan, periode, versi, aktor, keputusan, catatan, waktu, status sinkronisasi, dan jejak audit. Status “Disetujui” di Humanis hanya boleh tampil setelah aplikasi sumber mengonfirmasi keputusan.

Tangani duplikasi, retry, versi usang, keputusan paralel, timeout, dan kegagalan sinkronisasi. Jika hasil belum pasti, tampilkan status menunggu atau perlu rekonsiliasi. Jangan mengubahnya menjadi sukses hanya karena request sudah dikirim. Gunakan data sintetis dan label simulasi untuk pengujian lokal.

GAYA KODE: PONYTAIL
Tulis kode seperti senior engineer: bersih, ringkas, mudah dibaca, penamaan jelas, fungsi fokus, struktur modular seperlunya, komentar minimal yang berguna, tanpa logika duplikat, tanpa abstraksi atau dependensi yang tidak diperlukan, serta tanpa file debug yang tertinggal.

Ikuti konvensi repository. Jika tooling atau aturan Ponytail benar-benar tersedia di lingkungan kerja, gunakan. Jangan mengarang bahwa tooling tersebut terpasang. Keringkasan kode tidak boleh menghilangkan validasi, kontrol akses, aksesibilitas, atau pengujian alur penting.

BATAS PERUBAHAN
- Jangan merombak seluruh repository sekaligus.
- Jangan mengganti UI Humanis Insight yang sudah ada secara massal.
- Jangan menghapus aplikasi PHP lama atau menyalin database produksi sebagai seed.
- Jangan membaca atau menampilkan .env, credential, token, dokumen siswa, atau dump data nyata.
- Jangan mengubah remote, push, deploy, merge, atau mengubah riwayat Git tanpa instruksi saya.
- Perubahan lintas repository harus dijelaskan dampaknya dan dikerjakan secara terpisah serta terukur.
- Pertahankan fungsi dan rute yang sudah berjalan.

URUTAN KERJA
1. Audit kedua repository dan seluruh lampiran. Buat tabel singkat berisi temuan, layar/file terkait, prinsip referensi yang relevan, perubahan yang dibutuhkan, dan prioritas.
2. Tentukan satu alur pertama yang paling berdampak dan dapat dikerjakan berdasarkan kode yang tersedia. Sebutkan file yang terdampak.
3. Implementasikan alur tersebut sampai selesai, termasuk responsivitas dan state penting. Jangan berhenti pada rekomendasi atau mockup.
4. Jalankan pemeriksaan yang relevan: lint, typecheck, tes alur yang terdampak, dan pemeriksaan visual desktop serta ponsel. Jika browser tersedia, periksa console dan ambil screenshot sebelum/sesudah.
5. Laporkan perubahan kode, hasil yang terlihat, hasil tes yang benar-benar dijalankan, serta keterbatasan yang nyata.
6. Pisahkan dengan tegas status “sudah berfungsi”, “simulasi lokal”, dan “menunggu konfigurasi atau keputusan sekolah”.
7. Jangan meminta konfirmasi berulang untuk pilihan implementasi rutin. Selesaikan pekerjaan yang bisa dilakukan dari kode dan dokumen yang tersedia.