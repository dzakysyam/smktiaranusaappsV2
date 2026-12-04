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
| `Border` (`Header - Top Bar Border #E5DFD4`) | `#E5DFD4` | `--color-border`, `--border-hairline`, `--separator` | Garis pemisah tipis header, panel, baris meja, kartu, dan tabel |
| Border kuat (turunan netral hangat) | `#CFC6B6` | `--border-strong` | Garis input form, tombol sekunder, dan batas tombol kontrol |
| `color-navy` (`Button - Tombol Utama Navy #123568`) | `#123568` | `--color-navy`, `--hi-blue` | Judul utama, CTA primer (`Masuk ke SENTRA`, `Masuk`), tab aktif, dan link aktif |
| Navy gelap (turunan hover / panel keputusan `#002049`) | `#0C2448` | `--hi-blue-deep`, `--hi-blue-dark` | State hover tombol utama dan penekanan kontras tinggi |
| `color-orange` (`oranye = aksen selektif`) | `#E88A2E` | `--color-orange`, `--hi-orange` | Aksen selektif: nomor meja aktif, segmen progres aktif, caret ketik sementara, dan tab aktif halaman Masuk |
| `Text` (`#2B3446`) | `#2B3446` | `--color-text`, `--ink` | Teks isi utama (kontras 11,4:1 di atas `#FFFDF8`) |
| Teks sekunder (turunan isi) | `#434B59` | `--ink-soft` | Kalimat penjelas, label navigasi non-aktif |
| `Muted` (`#5E5A56`) | `#5E5A56` | `--color-muted`, `--muted` | Metadata, label kecil, keterangan antrean contoh (kontras 6,5:1 di atas `#FFFDF8`) |
| `Tata Usaha = lavender` (`Button Unduh Template #D3C7E8`) | `#D3C7E8` | `--color-lavender`, `--hi-lavender` | Penanda bidang Tata Usaha pada chip ekosistem SENTRA dan poin ringkasan |
| `color-sidebar` / `color-sidebar-surface` | `#171717` / `#222222` | `--color-sidebar`, `--color-sidebar-surface` | Token sinkronisasi identitas sidebar Humanis Insight |
| Status Hijau (`#2F7D3B` / `#4F8A5B` / `#E3F0DA`) | `#2F7D3B` / `#4F8A5B` / `#E3F0DA` | `--status-green`, `--status-green-bar`, `--status-green-bg` | Cap `Lunas`, status terverifikasi, dan transaksi diterima |
| Status Amber (`#8A5A00` / `#D69A32` / `#FBEFC8`) | `#8A5A00` / `#D69A32` / `#FBEFC8` | `--status-amber`, `--status-amber-bar`, `--status-amber-bg` | Cap `Tepat waktu`, pita `Data contoh`, dan status menunggu |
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
  - Judul baris meja / panel `h3`: `1.15rem` sampai `1.25rem`, bobot `600`.
  - Isi utama: `14px` sampai `15px` (`line-height: 1.55` sampai `1.62`), penjelas hero `clamp(1rem, 3.6vw, 1.15rem)`.
  - Metadata & label kecil: `12px` sampai `13px`.
- **Angka & nominal**: Gunakan `font-variant-numeric: tabular-nums` (`.num-col`) untuk nomor meja, nomor kwitansi, nominal rupiah (`Rp 1.250.000`), dan tanggal.
- **Huruf**: Gunakan sentence case. Hindari label bernomor dekoratif seperti `00 /`, `01 /`, atau huruf kapital penuh berulang.

## 3. Struktur Layout (Mobile-First)

Breakpoint responsif dirancang mobile-first dan diverifikasi pada lebar `360`, `390`, `768`, dan `1440 px` tanpa overflow horizontal (`scrollWidth <= innerWidth`):

### Landing (`/`)
1. **Header sticky tenang**: Latar `#FFFDF8` dengan border bawah `#E5DFD4`. Pada layar `< 640 px` menampilkan logo SENTRA dan satu CTA `Masuk ke SENTRA` (`min-height: 44 px`). Pada `>= 640 px` menampilkan tautan tenang `Alur kerja` dan `Ringkasan` sebelum tombol masuk.
2. **Hero (`#beranda`)**:
   - Mobile (`360` dan `390 px`): 1 kolom vertikal berurutan (identitas singkat, satu judul `Ruang kerja Tata Usaha`, satu kalimat penjelas, tombol penuh `Masuk ke SENTRA`, tautan sekunder `Lihat alur kerja`, diikuti panggung robot 3D di bawahnya).
   - Desktop (`>= 960 px`): split asimetris 2 kolom (`1.15fr` teks di kiri, `0.85fr` panggung robot 3D di kanan) dengan ruang lega di atas kanvas `#F8F3E8`.
3. **Marquee ekosistem SMK Tiara Nusa One**: Berada di antara hero dan alur kerja pada permukaan `#FFFDF8`, menyelaraskan 7 modul sekolah dari Humanis Insight (`Humanis Insight`, `SENTRA Tata Usaha`, `E-Raport`, `RIASEC`, `E-Point`, `Tracer Study`, `Presta`). Berhenti saat hover/fokus dan berubah menjadi daftar terbungkus statis saat `prefers-reduced-motion: reduce`.
4. **Alur kerja 7 meja (`#perjalanan`)**:
   - Heading `Alur kerja Tata Usaha` + tautan `Lompati ke ringkasan` + bilah indikator `Meja XX / 07` yang menempel pada layar `>= 768 px`.
   - Daftar 7 meja (`Data murid`, `Tarif`, `Tagihan`, `Loket pembayaran`, `Tunggakan`, `Laporan`, `Kepala Sekolah`) disusun sebagai daftar baris editorial berpemisah hairline pada satu wadah `#FFFDF8` (bukan tujuh kartu terpisah seragam).
   - Desktop (`>= 960 px`): panggung robot 3D pendamping menempel (`sticky`) di sisi kanan dan tersinkronisasi lewat GSAP `ScrollTrigger`. Mobile: mengalir vertikal normal tanpa mengunci guliran.
   - Di bagian bawah alur kerja ditampilkan blok `Contoh antrean loket` berlabel `Data contoh` dengan cap `Diterima`, `Lunas`, dan `Tepat waktu`.
5. **Ringkasan akhir (`#ringkasan-akhir`)**: Komposisi 2 kolom asimetris pada `#FFFDF8` (ajakan masuk di kiri, daftar 3 manfaat berpemisah hairline di kanan, tanpa kartu gelap seragam). Tautan pratinjau lokal hanya muncul saat `NODE_ENV=development`.

### Halaman Masuk (`/masuk`)
- Kanvas `#F8F3E8` dengan panel split `#FFFDF8` berborder `#E5DFD4`.
- Kolom kiri memuat logo resmi SENTRA, robot 3D interaktif dengan fallback SVG, dan status Humanis SSO. Kolom kanan memuat form kredensial aktif (NIP/nama pengguna, sandi, captcha) dan tombol `Masuk lewat Humanis SSO` dengan target klik minimal `44 px`.
- Tautan `Lihat pratinjau lokal` hanya tampil saat mode development.

### Dashboard & Ruang Kerja (`/dashboard` dan rute internal)
- `AppShell` memakai kanvas `#F8F3E8`, sidebar dan topbar `#FFFDF8` berborder `#E5DFD4`, menu aktif bertint biru `#DCEAF7` dengan teks `#123568`, serta navigasi bawah mobile pada layar sempit.
- Seluruh alur RBAC (Staff TU, Kepala TU, Kepala Sekolah hanya baca, Admin khusus data master) dan SSO OIDC Humanis tetap dipertahankan di server.

## 4. Gaya Copy

- Gunakan Bahasa Indonesia yang terdengar seperti staf Tata Usaha sekolah menjelaskan fungsi aplikasi secara langsung dan singkat.
- **Jangan gunakan em dash (`—`) maupun en dash (`–`)** pada copy antarmuka.
- Copy hero baku:
  - Judul: `Ruang kerja Tata Usaha`
  - Penjelas: `Kelola data murid, pembayaran, dan laporan sekolah.`
  - CTA utama: `Masuk ke SENTRA`
  - Tautan sekunder: `Lihat alur kerja`
- Hindari jargon promosi, klaim tanpa data, dan angka contoh tanpa label `Data contoh` atau `Data demo`.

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
4. **Robot 3D (`SentraRobot`) & Marquee (`EcosystemMarquee`)**:
   - Robot 3D dimuat dinamis di sisi klien dengan fallback poster SVG statis saat WebGL gagal atau `prefers-reduced-motion: reduce`.
   - Marquee ekosistem berhenti saat hover/fokus dan menampilkan jalur tunggal terbungkus saat `prefers-reduced-motion: reduce`.

## 6. Indeks Screenshot Terbaru dan Perintah Capture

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
