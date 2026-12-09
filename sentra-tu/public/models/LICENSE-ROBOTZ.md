# Lisensi dan Status Aset Robot SENTRA-TU

> **Status 7 Desember 2026:** robot yang tampil di SENTRA (latar landing, halaman Masuk, poster SVG di 404, footer, dan fallback) adalah ilustrasi SENTRA orisinal yang dibangun dari geometri Three.js dan SVG. Tidak ada model atau file Robotz yang dipakai, sehingga tidak ada kredit Robotz di antarmuka. Catatan di bawah hanya berlaku bila suatu saat model Robotz resmi dipasang.

## 1. Verifikasi Lisensi Resmi: Robotz oleh ThreeDee

- **Nama paket**: Robotz (Free / Modular 3D Robot Pack)
- **Penerbit**: ThreeDee (`threedee.design`)
- **Sumber resmi**:
  - Halaman paket: `https://www.threedee.design/3d-packs/robotz`
  - Halaman lisensi: `https://www.threedee.design/license`
- **Tanggal pemeriksaan**: 2 Desember 2026
- **Jenis lisensi**: Non-exclusive, worldwide, royalty-free license untuk proyek personal dan komersial.
- **Hak penggunaan**:
  - Boleh digunakan pada situs web, aplikasi, presentasi, dan pekerjaan klien (komersial maupun non-komersial).
  - Boleh dimodifikasi (material, warna, pose, dan animasi pada file sumber Blender).
  - Boleh disertakan dalam aplikasi terkompilasi selama file sumber mentah tidak dibagikan ulang sebagai aset berdiri sendiri.
- **Kewajiban atribusi**:
  - Secara hukum tidak diwajibkan untuk penggunaan normal, namun ThreeDee menganjurkan pencantuman kredit. Pasang kredit di antarmuka bila model Robotz benar-benar dipakai.
- **Batasan penting**:
  - Dilarang menjual ulang, menyewakan, melisensikan ulang, atau mendistribusikan file mentah (`.blend`, paket asli, atau turunan standalone) ke pihak lain.
  - Dilarang memasukkan aset ke perpustakaan aset publik, template jualan, atau alat generator yang memungkinkan pihak ketiga mengekstrak file 3D secara bebas.
  - Dilarang memakai aset untuk pelatihan model AI atau pembuatan dataset tanpa perjanjian terpisah.
  - Jangan pernah commit file `.blend` mentah ke repositori Git.

## 2. Status Aset di Repositori Saat Ini

- **Model 3D (`public/models/sentra-robot.glb`)**: **Belum tersedia di repositori.**
  - Penyebab: paket Robotz resmi hanya dapat diunduh melalui akun/checkout resmi ThreeDee (`threedee.design`) dalam format `.blend`, dan perangkat lunak Blender belum terpasang pada lingkungan kerja ini.
  - Sesuai kebijakan lisensi dan keamanan, tidak ada aset dari sumber tidak resmi atau model pengganti tanpa lisensi yang dimasukkan.
- **Fallback 2D & Poster Statis (`public/models/sentra-robot-poster.svg`)**: **Tersedia dan aktif.**
  - Ilustrasi vektor orisinal khusus SENTRA-TU (warna putih/abu lembut, layar navy gelap `#102B47`, ekspresi cream/emas `#F6F3EC` dan `#D4A263`, aksen navy `#173B63`), berukuran di bawah 10 KB (batas target <= 150 KB).

## 3. Langkah Manual Ekspor Robotz ke `.glb` (Saat Paket Tersedia)

Jika pengembang sudah mengunduh paket resmi Robotz dari `threedee.design` dan memasang Blender:

1. Buka file `.blend` Robotz di Blender (simpan file `.blend` di luar repo Git).
2. Pilih satu varian robot yang rapi dan ramah untuk Tata Usaha.
3. Sesuaikan material agar selaras dengan identitas SENTRA:
   - Badan: putih atau abu lembut (`#F4F6F8`)
   - Layar wajah: navy gelap (`#102B47`)
   - Ekspresi mata/mulut: cream (`#F6F3EC`) atau emas (`#D4A263`)
   - Aksen sendi/telinga: navy SENTRA (`#173B63`)
4. Pastikan klip animasi yang tersedia diberi nama konsisten (opsional: `idle`, `wave`, `point`, `shrug`, `celebrate`, `think`; komponen `SentraRobotCanvas.tsx` otomatis memetakan klip yang tersedia dan tidak mengarang klip yang tidak ada).
5. Ekspor sebagai `glTF Binary (.glb)` dengan kompresi geometri/tekstur ke:
   `sentra-tu/public/models/sentra-robot.glb`
   (target ukuran maksimal 1,5 MB).
6. Opsional: render satu poster PNG transparan (`<= 150 KB`) bila ingin mengganti poster SVG.
7. Komponen `src/components/robot/SentraRobot.tsx` akan otomatis mendeteksi `/models/sentra-robot.glb` dan mengaktifkan tampilan WebGL 3D saat WebGL tersedia dan `prefers-reduced-motion` tidak aktif.
