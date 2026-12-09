# Acuan Desain SENTRA (Tata Usaha SMK Tiara Nusa One)

Dokumen ini menjadi satu-satunya acuan desain untuk aplikasi SENTRA di `smktiaranusaapp/sentra-tu`. Seluruh halaman publik (landing), halaman Masuk (`/masuk`), dan ruang kerja internal (`/dashboard`, loket pembayaran, data murid, tunggakan, surat keluar, laporan, pengaturan, dan data master) wajib mengikuti token, tipografi, gaya copy, serta aturan gerak di dokumen ini.

## 1. Sumber Warna Figma dan Pemetaan Token CSS

Seluruh nilai warna inti diambil dan diverifikasi langsung dari dua berkas sumber desain proyek:
- `smktiaranusaapp/Humanis Insight.fig` (chunk `canvas.fig` yang diekstrak langsung dari berkas `.fig`)
- `Humanis-Insight/SMK Tiara Nusa One.figcraft` (berkas `document.json` untuk detail warna komponen, border, teks, dan aksen bidang)

| Sumber Figma | Nilai Hex Terverifikasi | Token CSS (`src/app/style.css`) | Pemakaian nyata di SENTRA |
| --- | --- | --- | --- |
| `color-cream` (`Cream = kanvas`) | `#F8F3E8` | `--color-cream`, `--hi-cream`, `--surface-page` | Kanvas utama hero landing, halaman Masuk, dan latar belakang dashboard |
| `color-surface` (`Header - Top Bar Latar #FFFDF8`) | `#FFFDF8` | `--color-surface`, `--hi-cream-light`, `--surface-primary` | Header, marquee band, panel alur kerja, kartu Masuk, sidebar, topbar, dan tabel |
| `Border` (`Header - Top Bar Border #E5DFD4`) | `#E5DFD4` | `--color-border`, `--border-hairline`, `--separator` | Garis pemisah tipis header, panel, baris tahap, kartu, dan tabel |
| Border kuat (turunan netral hangat) | `#CFC6B6` | `--border-strong` | Garis input form, tombol sekunder, dan batas tombol kontrol |
| `color-navy` (`Button - Tombol Utama Navy #123568`) | `#123568` | `--color-navy`, `--hi-blue` | Judul utama, CTA primer (`Masuk ke SENTRA`, `Masuk`), tab aktif, dan link aktif |
| Navy gelap (turunan hover / panel keputusan `#002049`) | `#0C2448` | `--hi-blue-deep`, `--hi-blue-dark` | State hover tombol utama dan penekanan kontras tinggi |
| `color-orange` (`oranye = aksen selektif`) | `#E88A2E` | `--color-orange`, `--hi-orange` | Aksen selektif: nomor tahap aktif, segmen progres aktif, caret ketik sementara, dan tab aktif halaman Masuk |
| `Text` (`#2B3446`) | `#2B3446` | `--color-text`, `--ink` | Teks isi utama (kontras 11,4:1 di atas `#FFFDF8`) |
| Teks sekunder (turunan isi) | `#434B59` | `--ink-soft` | Kalimat penjelas, label navigasi non-aktif |
| `Muted` (`#5E5A56`) | `#5E5A56` | `--color-muted`, `--muted` | Metadata dan label kecil (kontras 6,5:1 di atas `#FFFDF8`) |
| `Tata Usaha = lavender` (`Button Unduh Template #D3C7E8`) | `#D3C7E8` | `--color-lavender`, `--hi-lavender` | Penanda bidang Tata Usaha pada chip ekosistem SENTRA dan poin ringkasan |
| `color-sidebar` / `color-sidebar-surface` | `#171717` / `#222222` | `--color-sidebar`, `--color-sidebar-surface` | Token sinkronisasi identitas sidebar Humanis Insight |
| Status Hijau (`#2F7D3B` / `#4F8A5B` / `#E3F0DA`) | `#2F7D3B` / `#4F8A5B` / `#E3F0DA` | `--status-green`, `--status-green-bar`, `--status-green-bg` | Cap `Lunas`, status terverifikasi, dan transaksi diterima |
| Status Amber (`#8A5A00` / `#D69A32` / `#FBEFC8`) | `#8A5A00` / `#D69A32` / `#FBEFC8` | `--status-amber`, `--status-amber-bar`, `--status-amber-bg` | Cap `Tepat waktu` pada tahap alur kerja dan status menunggu |
| Status Merah (`#B3261E` / `#C65353` / `#F9DEDB`) | `#B3261E` / `#C65353` / `#F9DEDB` | `--status-red`, `--status-red-bar`, `--status-red-bg` | Penolakan, pembatalan kwitansi, dan peringatan galat |
| Status Biru (`#1F5C99` / `#477EAC` / `#DCEAF7`) | `#1F5C99` / `#477EAC` / `#DCEAF7` | `--status-blue`, `--status-blue-bar`, `--status-blue-bg` | Cap `Diterima`, status aktif navigasi, dan tautan interaktif |

Aturan warna:
1. Jangan menambahkan nilai hex baru di komponen ketika token semantik di `:root` sudah tersedia.
2. Permukaan utama tetap tenang (`#F8F3E8` dan `#FFFDF8`); oranye `#E88A2E` dipakai secara selektif, bukan untuk seluruh tombol atau latar kartu.
3. Kontras teks normal minimal 4,5:1 dan fokus keyboard terlihat jelas dengan outline solid.

## 2. Tipografi

- **Font utama**: `Plus Jakarta Sans` (`--font-jakarta`), dengan `Inter` (`--font-inter`) sebagai fallback teknis.
- **Skala ukuran**:
  - Hero `h1`: `clamp(2rem, 8.2vw, 3.35rem)`, bobot `700`, `line-height: 1.08`, `letter-spacing: -0.03em`.
  - Heading bagian `h2`: `clamp(1.6rem, 5.2vw, 2.35rem)`, bobot `700`, `line-height: 1.15`.
  - Judul baris tahap / panel `h3`: `1.15rem` sampai `1.25rem`, bobot `600`.
  - Isi utama: `14px` sampai `15px` (`line-height: 1.55` sampai `1.62`), penjelas hero `clamp(1rem, 3.6vw, 1.15rem)`.
  - Metadata & label kecil: `12px` sampai `13px`.
- **Angka & nominal**: Gunakan `font-variant-numeric: tabular-nums` (`.num-col`) untuk nomor tahap, nomor kwitansi, nominal rupiah (`Rp 1.250.000`), dan tanggal.
- **Huruf**: Gunakan sentence case. Hindari label bernomor dekoratif seperti `00 /`, `01 /`, atau huruf kapital penuh berulang.

## 3. Struktur Layout (Mobile-First)

Breakpoint responsif dirancang mobile-first dan diverifikasi pada lebar `360`, `390`, `768`, dan `1440 px` tanpa overflow horizontal (`scrollWidth <= innerWidth`):

### Landing (`/`)
1. **Header sticky tenang**: Latar `#FFFDF8` dengan border bawah `#E5DFD4`. Pada layar `< 640 px` menampilkan logo SENTRA dan satu CTA `Masuk ke SENTRA` (`min-height: 44 px`). Pada `>= 640 px` menampilkan tautan tenang `Alur kerja` dan `Ringkasan` sebelum tombol masuk.
2. **Hero (`#beranda`)**:
   - Mobile (`< 680 px`): 1 kolom vertikal berurutan (identitas singkat, judul `Ruang kerja Tata Usaha`, kalimat penjelas, tombol penuh `Masuk ke SENTRA`, tautan `Lihat alur kerja`, sapaan Sentra). Blok teks diberi alas kertas `rgba(248, 243, 232, 0.88)` dan robot tampil di bawahnya.
   - Tablet dan desktop (`>= 680 px`): teks memakai kolom kiri (sekitar 55 sampai 60%), robot tampil di sisi kanan lewat `setViewOffset` kamera.
3. **Marquee ekosistem SMK Tiara Nusa One**: Berada di antara hero dan alur kerja pada permukaan `#FFFDF8`, menyelaraskan 7 modul sekolah dari Humanis Insight (`Humanis Insight`, `SENTRA Tata Usaha`, `E-Raport`, `RIASEC`, `E-Point`, `Tracer Study`, `Presta`). Berhenti saat hover/fokus dan berubah menjadi daftar terbungkus statis saat `prefers-reduced-motion: reduce`.
4. **Alur kerja 7 tahap (`#perjalanan`)**:
   - Heading `Alur kerja Tata Usaha` + tautan `Lompati ke ringkasan` + bilah indikator `XX / 07` (tanpa kata `meja`; tidak ada tombol `Lihat meja`).
   - Pola **pin lalu hand off**: pada layar `>= 768 px` bilah menempel tepat di bawah header situs (`top: var(--landing-header-h) + 12px`, tinggi header diukur JS). Saat menempel (`.is-stuck`) pita krem `14px` di atasnya menutup kartu yang sudah lewat, jadi tidak ada kartu yang terlihat di atas bilah. Induk sticky berakhir di kartu terakhir, sehingga bilah ikut tergulir pergi setelah tahap 07.
   - Gerak scroll mengikuti pola gsap.com: garis progres oranye `3px` di tepi bawah bilah diisi dengan `scrub: 1` sepanjang daftar; isi kartu naik dan menebal (`y 48 -> 0`, opasitas `0,3 -> 1`) saat masuk; angka besar bergeser pelan (parallax `+-18px`). `gsap.matchMedia()` memisahkan versi layar lebar dan ponsel; `prefers-reduced-motion` mematikan semuanya.
   - Daftar 7 tahap (`Data murid`, `Tarif`, `Tagihan`, `Loket pembayaran`, `Tunggakan`, `Laporan`, `Kepala Sekolah`) disusun sebagai daftar baris editorial berpemisah hairline pada satu wadah `#FFFDF8` (bukan tujuh kartu terpisah seragam).
   - Robot latar tidak lagi berada di kartu atau bingkai. Daftar tahap memakai kolom kiri 60% di desktop agar robot terlihat di kanan. GSAP `ScrollTrigger` menandai tahap aktif; tombol nomor tahap mengunci pemicu sampai guliran selesai. Kepala robot sejajar tepi atas kartu aktif saat bilah belum menempel, lalu tetap tepat di bawah bilah setelah menempel (tidak pernah masuk ke balik bilah).
   - Blok contoh antrean loket dihapus: landing tidak menampilkan angka atau data contoh.
5. **Ringkasan akhir (`#ringkasan-akhir`)**: Komposisi 2 kolom asimetris pada `#FFFDF8` (ajakan masuk di kiri, daftar 3 manfaat berpemisah hairline di kanan, tanpa kartu gelap seragam). Tautan pratinjau lokal hanya muncul saat `NODE_ENV=development`.

### Halaman Masuk (`/masuk`)
- Kanvas `#F8F3E8` dengan panel split `#FFFDF8` berborder `#E5DFD4`.
- Kolom kiri memuat logo resmi SENTRA, robot 3D interaktif dengan fallback SVG, dan status Humanis SSO. Kolom kanan hanya memuat penjelasan bahwa masuk langsung di website ini dinonaktifkan dan tombol utama navy `Masuk lewat Humanis SSO` (tinggi `48 px`). Tidak ada form nama pengguna, kata sandi, atau captcha; `/api/auth/credentials` menjawab `410`. Saat OIDC belum dikonfigurasi, tombol tampil redup dengan `aria-disabled` dan catatan konfigurasi.
- Tautan `Lihat pratinjau lokal` hanya tampil saat mode development.

### Dashboard & Ruang Kerja (`/dashboard` dan rute internal)
- `AppShell` memakai kanvas `#F8F3E8`, sidebar dan topbar `#FFFDF8` berborder `#E5DFD4`, menu aktif bertint biru `#DCEAF7` dengan teks `#123568`, serta navigasi bawah mobile pada layar sempit. Pita `Data demo` di topbar sudah dicabut.
- **Beranda (`/dashboard`) menjawab satu pertanyaan: apa yang perlu ditindaklanjuti petugas TU pada periode terpilih.** Urutan desktop `1440 x 900`:
  1. Judul, sumber data, pilihan periode `Harian / Mingguan / Bulanan` (tab geser, `aria-pressed`), dan `Cetak ringkasan`.
  2. Empat KPI (`Perlu ditindaklanjuti`, `Surat diperbarui`, `Laporan diperbarui`, `Uang masuk`). Angka besar tabular, badge selisih terhadap periode sebelumnya hanya bila kedua periode punya data, dan seluruh kartu bisa dibuka ke modulnya.
  3. Grid 12 kolom: tren 8 kolom (batang per periode, pilihan `Pekerjaan / Uang masuk`, nilai terbaca lewat hover, fokus keyboard, atau ketuk) dan panel `Perlu ditindaklanjuti` 4 kolom berupa kartu terang (`--surface-primary`, garis atas oranye `3px`, badge angka krem oranye) supaya selaras dengan kartu lain, ringkasan per status, tiga antrean yang paling lama menunggu, dan tautan ke daftar.
  - **Tab geser** (`Harian / Mingguan / Bulanan`, `Pekerjaan / Uang masuk`, dan tab jenis pekerjaan) memakai transisi `Tabs sliding` dari transitions.dev: bar `--surface-secondary` berbentuk kapsul, pill `--surface-primary` yang bergeser ke tab aktif (`250ms`, `cubic-bezier(0.22, 1, 0.36, 1)`), teks aktif `--hi-blue`. Posisi pill ditulis `useSlidingPill` (`src/components/motion/use-sliding-pill.ts`); saat halaman pertama tampil dan saat ukuran berubah pill langsung pindah tanpa animasi, dan `prefers-reduced-motion` mematikan gerak. Tebal huruf aktif dan tidak aktif sama supaya lebar tab tidak berubah.
  4. `Daftar pekerjaan` selebar konten: tab jenis, chip status berjumlah, pencarian, rentang waktu (`Semua waktu` atau periode berjalan), header tetap, dan sort kolom `Pekerjaan`, `Status`, `Diperbarui` dengan `aria-sort`.
  5. `Ringkasan status` empat panel bersegmen (surat, laporan, pengiriman ke Humanis, pembayaran murid).
- Ponsel: KPI 2 x 2, panel tindak lanjut tepat setelah KPI, tren 170 px, tabel menjadi kartu dengan pilihan `Urutkan` karena header disembunyikan.
- Kondisi data: skeleton mengikuti ukuran panel, nilai `0` tetap angka, data tanpa tanggal tampil `Belum tercatat`, sumber yang gagal dibaca tampil `Gagal dimuat` dengan tombol `Coba lagi` yang memuat ulang halaman.
- Tren pekerjaan memakai tanggal perubahan status terakhir (`updatedAt`), uang masuk memakai `tanggalBayar` pembayaran `DITERIMA` atau `VERIFIED`. Kontrak belum menetapkan tenggat, jadi antrean menampilkan lama menunggu tanpa label terlambat.
- Oranye `#E88A2E` hanya untuk batang tren yang sedang dibaca dan penghitung antrean.

### Teks di ponsel
- Di bawah `680 px` paragraf, butir daftar, kutipan, dan keterangan rata kanan kiri dengan pemenggalan kata otomatis (`lang="id"`). Blok yang sengaja rata tengah lewat kelas tetap di tengah.

### Profil akun, foto, dan penanda online (ruang kerja)
- Sidebar dibuka dengan blok profil seperti portal kampus: avatar `76 px` (foto atau inisial), nama huruf kapital, peran, dan status `Online`. Saat sidebar diciutkan hanya avatar `40 px` yang tersisa.
- Titik hijau `#1F9D55` di pojok kanan bawah avatar berdenyut seperti detak jantung (`presence-heartbeat`, `1.4s`: dua denyut cepat lalu jeda, tiap denyut memancarkan cincin hijau) selama sesi SSO aktif dan perangkat tersambung internet; berubah abu-abu `Offline` saat `navigator.onLine` palsu. `prefers-reduced-motion` mematikan kedip.
- Topbar kanan: tombol akun (nama, peran, avatar `36 px`) membuka panel berkepala navy berisi avatar, nama, peran, status, lalu `Tambah foto profil` atau `Ganti foto profil` dan `Keluar`. Escape dan klik di luar menutup panel, fokus kembali ke tombol.
- Foto disimpan di SENTRA sendiri (tabel `ProfilePhoto`, kunci subjek SSO), bukan di Humanis. Browser memotong tengah dan mengecilkan ke `256 x 256` WebP (sekaligus membuang EXIF), server memeriksa byte awal JPG/PNG/WebP dan batas `1 MB`. Hanya sesi bertanda SSO (`auth: "sso"` dari `/api/auth/callback`) yang boleh mengunggah atau menghapus; sesi lain melihat menu nonaktif dengan catatan.

### Pengingat laporan dari Humanis
- Lonceng `44 px` di topbar kanan dengan badge angka merah (transisi `Notification badge` dari transitions.dev: geser diagonal `260ms` lalu pop `500ms`, mati saat `prefers-reduced-motion`). Panel bergaya notifikasi Android: baris berisi ikon inisial sumber, `sumber • waktu` (mis. `lewat 8 hari`, `10 hari lagi`, `revisi`), judul pendek, dan chevron untuk rincian serta catatan Kepala Sekolah. Warna netral; hanya titik merah kecil untuk yang terlambat.
- Beranda menampilkan kartu `Pengingat laporan` (maksimal 3 baris) tanpa tombol tutup. Kartu hilang sendiri setelah Humanis menerima laporan. `Tandai dibaca` hanya mematikan badge sampai daftar berubah.
- Data dari `GET /api/pengingat` (sesi wajib) yang meneruskan ke Humanis `GET /api/v1/integrations/compliance` dengan service+jwt `compliance:read`, disimpan 20 detik; klien menarik ulang tiap 60 detik dan saat tab aktif kembali.

### Halaman 404
- Kanvas mendekati `100svh`, angka `404` raksasa navy dengan opasitas rendah dan mask memudar ke bawah, robot SENTRA (`shrug`) di tengah, judul `Halaman tidak ditemukan`, satu tombol utama `Kembali ke beranda`, dan tautan teks `Buka ruang kerja`. Pada layar pendek (`max-height: 560px`) robot disembunyikan agar tombol tetap terjangkau.

### Footer landing
- Tampil setelah `#ringkasan-akhir` dan menggantikan footer global pada landing. Identitas sekolah, halaman SENTRA, kontak resmi (telepon, WhatsApp, email, website), dan media sosial (Instagram, Threads, TikTok, YouTube, Facebook sebagai teks karena URL resmi belum terverifikasi).
- Adegan langit, bukit, dan poster robot bergaya keramik digambar dengan CSS dan SVG (tanpa media tambahan). Sakelar siang/malam (`role="switch"`, `aria-checked`, nama akses `Mode malam`, label terlihat `Siang / Malam`) mengganti adegan siang ke malam: trek langit biru dengan awan dan matahari bergeser menjadi langit navy berbintang dengan bulan berkawah (`450ms`, pegas ringan), dibungkus kapsul navy transparan di kanan bawah adegan (tengah di ponsel). Bintang berkedip dan robot melayang hanya setelah footer mendekati layar dan bila `prefers-reduced-motion` tidak aktif.
- Seluruh alur RBAC (Staff TU, Kepala TU, Kepala Sekolah hanya baca, Admin khusus data master) dan SSO OIDC Humanis tetap dipertahankan di server.

## 4. Gaya Copy

- Gunakan Bahasa Indonesia yang terdengar seperti staf Tata Usaha sekolah menjelaskan fungsi aplikasi secara langsung dan singkat.
- **Jangan gunakan em dash (`—`) maupun en dash (`–`)** pada copy antarmuka.
- Copy hero baku:
  - Judul: `Ruang kerja Tata Usaha`
  - Penjelas: `Kelola data murid, pembayaran, dan laporan sekolah.`
  - CTA utama: `Masuk ke SENTRA`
  - Tautan sekunder: `Lihat alur kerja`
- Hindari jargon promosi, klaim tanpa data, dan angka atau data contoh di halaman publik.

## 5. Aturan Animasi Teks dan Gerak

Seluruh animasi teks berada di `src/components/motion/TextMotion.tsx`:
1. **`TypewriterText` (kalimat penjelas hero)**:
   - Berjalan **satu kali** setelah hidrasi (`20 ms` per karakter, total sekitar `1,0 detik`).
   - Lapisan `.typewriter-reserve` (`visibility: hidden`) menahan dimensi akhir teks sehingga posisi CTA dan elemen di bawahnya tidak pernah bergeser (`CLS = 0`).
   - Kursor ketik (`.typewriter-caret`) langsung hilang begitu karakter terakhir selesai muncul.
   - Judul `h1` dan tombol CTA langsung tampil sejak render awal tanpa ditunda.
2. **`WordStaggerHeading` (heading bagian, mis. `Alur kerja Tata Usaha` dan `Siap dipakai setiap hari`)**:
   - Berjalan **satu kali** saat heading masuk viewport melalui `IntersectionObserver` dengan jeda `50 ms` per kata.
3. **Fallback & Aksesibilitas**:
   - Saat JavaScript mati (SSR/static HTML) atau `prefers-reduced-motion: reduce` aktif, seluruh teks langsung tampil utuh tanpa animasi dan tanpa kursor ketik.
   - Pembaca layar membaca kalimat lengkap **satu kali** melalui lapisan `.sr-only`, sementara lapisan visual animasi diberi `aria-hidden="true"`.
4. **Robot latar landing (`RobotBackdrop`), robot halaman Masuk (`SentraRobotCanvas`), dan Marquee (`EcosystemMarquee`)**:
   - Satu canvas penuh `position: fixed` di belakang konten landing. Model bersama di `robot-model.ts`: robot keramik putih kartun (three.js r187, `MeshPhysicalMaterial`, `RoomEnvironment`, ACES, bayangan PCF), cincin wajah gradasi `#ff3d8b`, `#ff5a5f`, `#ff8a3d`, `#ffb347`, tiga LED dada, lencana logo SMK Tiara Nusa (`public/branding/logo-tiara-nusa.webp`) di dada, dan alas silinder arang.
   - Kamera agak dari atas dan samping (kesan isometrik) lalu berpindah halus mengikuti scroll: beranda (seluruh badan, kepala miring, melambai), alur kerja (lebih dekat, layar wajah selalu menampilkan nomor tahap aktif), ringkasan (layar wajah tanda centang, pose merayakan). Kepala dan mata mengikuti kursor mouse; mata berkedip setiap 2,5 sampai 5,5 detik.
   - Render berhenti saat footer menutup canvas atau tab tersembunyi. Saat `prefers-reduced-motion: reduce`, robot tetap tampil sebagai gambar diam tanpa gerak idle dan hanya digambar ulang saat posisi scroll berubah. Poster SVG bergaya sama dipakai bila WebGL tidak tersedia, di halaman 404, dan di footer.
   - Marquee ekosistem berhenti saat hover/fokus dan menampilkan jalur tunggal terbungkus saat `prefers-reduced-motion: reduce`.

## 6. Aset gambar

- Gambar tampilan di `public/` memakai WebP (`branding/sentra-logo.webp`, `branding/sentra-icon.webp`, `images/ecosystem/*.webp`) dengan ukuran intrinsik dan transparansi asli.
- `src/app/icon.png` tetap PNG karena konvensi ikon Next.js tidak menerima WebP. Screenshot `assets/design/latest/*.png` tetap PNG karena dikelola `capture:design`.

## 7. Indeks Screenshot Terbaru dan Perintah Capture

Semua tangkapan layar dokumentasi disimpan di luar `public/` agar tidak disajikan sebagai aset publik pengguna, tepatnya di `sentra-tu/assets/design/latest/`:

| Halaman | Desktop (`1440 × 900`) | Mobile (`390 × 844`) | Catatan runtime |
| --- | --- | --- | --- |
| Landing (`/`) | `assets/design/latest/landing-desktop.png` | `assets/design/latest/landing-mobile.png` | Diambil setelah animasi typewriter selesai |
| Masuk (`/masuk`) | `assets/design/latest/masuk-desktop.png` | `assets/design/latest/masuk-mobile.png` | Termasuk panel SSO Humanis & robot 3D |
| Dashboard (`/dashboard`) | `assets/design/latest/dashboard-desktop.png` | `assets/design/latest/dashboard-mobile.png` | Login SSO sintetis akun Staff TU (`9000000000000005`) |

### Perintah capture ulang yang bisa dipakai kembali

Pastikan server Humanis Insight (`http://localhost:3000`) dan SENTRA (`http://localhost:3100`) sedang berjalan (misalnya lewat `.\start-all.ps1` dari root `P3L`), lalu jalankan dari `smktiaranusaapp/sentra-tu`:

```powershell
npm run capture:design
```

Skrip `scripts/capture-design-screenshots.mjs` otomatis:
1. Mengambil dan menimpa seluruh 6 gambar pada `assets/design/latest/` (`1440 × 900` dan `390 × 844`).
2. Memeriksa overflow horizontal pada `360`, `390`, `768`, dan `1440 px`.
3. Memverifikasi kestabilan posisi CTA selama efek typewriter, warna terender terhadap token Figma, serta keterbacaan penuh pada `prefers-reduced-motion: reduce`.
