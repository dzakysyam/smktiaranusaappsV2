# Panduan Data Uji Lokal, Akun Uji, dan Migrasi Database eRapor

## 1. Mengapa tampilan awal kosong (“Periode aktif belum ditetapkan”)?

Saat `DATABASE_URL` belum dihubungkan ke PostgreSQL (termasuk preview produksi yang menggunakan `ERAPORT_PREVIEW_STORE=memory`), `ambilStore()` memakai `MemoryStore({})` kosong tanpa data palsu. Karena tidak ada baris `Periode` yang berstatus `aktif = true`, halaman dasbor dan klasemen menampilkan status kosong yang aman (tanpa error `403` maupun `503`).

## 2. Menjalankan data dummy (khusus lokal / staging)

Data dummy memakai identitas sintetis (`Siswa Uji 01` – `Siswa Uji 24`, kelas `X Uji A`, `X Uji B`, `XI Uji A`, 2 periode akademik `2025/2026 GENAP` dan `2026/2027 GANJIL` aktif, 5 mapel dengan KKTP, nilai bervariasi termasuk peringkat seri `1, 1, 3` dan siswa di bawah ambang, serta 1 notifikasi belum dibaca untuk Kepala Sekolah). **Dilarang dan otomatis ditolak pada produksi.**

### Opsi A — Mode in-memory lokal (tanpa PostgreSQL)
```powershell
$env:ERAPORT_LOCAL_DEMO = "1"
npm --prefix smktiaranusaapps/eraport-v2 run dev
```
Untuk mengembalikan ke kondisi kosong, matikan server dan hapus `$env:ERAPORT_LOCAL_DEMO`.

### Opsi B — Seed PostgreSQL lokal / staging
Pastikan `DATABASE_URL` mengarah ke database lokal/staging (bukan produksi) dan skema Prisma sudah diterapkan:
```powershell
npm --prefix smktiaranusaapps/eraport-v2 run seed:uji
```
Untuk menghapus seluruh data uji (`id` berawalan `uji-`) tanpa menyentuh data asli:
```powershell
npm --prefix smktiaranusaapps/eraport-v2 run seed:uji:reset
```

### Route yang dapat diperiksa setelah data uji aktif
- `/dasbor` — ringkasan eksekutif, jumlah kelas/siswa/guru/mapel, tren 2 periode, siswa di bawah kriteria, dan kesiapan rapor.
- `/klasemen` — peringkat/ranking berdasarkan rumus `RATA_WAJIB_V1` (termasuk tie `1, 1, 3` antara `Siswa Uji 02` dan `Siswa Uji 03`).
- `/bawah-ambang` — daftar siswa di bawah KKTP (`Siswa Uji 04`, `Siswa Uji 10`).
- `/leger` — leger nilai per kelas dan mapel.
- `/rapor` — tinjauan rapor kelas (`X Uji A` berstatus `DIAJUKAN` siap ditinjau Kepala Sekolah; `XI Uji A` berstatus `TERBIT`).
- `/notifikasi` & popup notifikasi — 1 notifikasi belum dibaca untuk `KEPALA_SEKOLAH`.

## 3. Migrasi database eRapor PHP lama (multi-tahun & tracking peringkat)

Dump SQL database eRapor lama **tidak disimpan di repository** karena berisi data pribadi siswa. Skrip migrasi sudah tersedia di [impor-eraport-lama.ts](../scripts/impor-eraport-lama.ts):

```powershell
# 1. Uji baca dump tanpa menulis ke DB
npm --prefix smktiaranusaapps/eraport-v2 run impor:eraport-lama -- C:\path\ke\eraport_lama.sql --uji

# 2. Impor ke PostgreSQL eRapor v2 (tambahkan --aktifkan untuk periode terbaru)
npm --prefix smktiaranusaapps/eraport-v2 run impor:eraport-lama -- C:\path\ke\eraport_lama.sql --aktifkan
```

Karena tabel `Periode`, `Nilai`, dan perhitungan tren/peringkat (`RATA_WAJIB_V1`) dipisahkan berdasarkan `periodeId`, mengimpor dump setiap semester/tahun ajaran lama ke PostgreSQL secara otomatis melacak riwayat nilai dan tren peringkat lintas tahun.

## 4. Akun uji lokal (Humanis Insight mode in-memory)

Pada Humanis Insight lokal tanpa `DATABASE_URL`, tersedia seed akun demo di `Humanis-Insight/backend/src/infrastructure/auth/in-memory-identity-repository.ts` (kata sandi lokal didefinisikan pada konstanta `DEMO_SSO_PASSWORD` di berkas tersebut, **tidak** dipakai di produksi):

| Peran | Identifier (NIP/NIS) | Email Demo Lokal | Akses eRapor |
|---|---|---|---|
| `KEPALA_SEKOLAH` | `9000000000000001` | `kepala-sekolah.demo@example.sch.id` | Monitoring penuh (`/dasbor`, `/klasemen`, `/leger`, `/rapor`, `/bawah-ambang`, `/feedback`, `/kalender`) — tanpa ubah nilai |
| `GURU` | `9000000000000004` | `guru.demo@example.sch.id` | Input nilai & kelas binaan |
| `BK` | `9000000000000003` | `bk.demo@example.sch.id` | Baca bawah ambang, ujian, tindak lanjut |
| `ADMIN` | `9000000000000002` | `admin.demo@example.sch.id` | Ditolak `403` (menunggu CR-003 penuh) |
| `SISWA` | `20260001` | `siswa1.demo@example.sch.id` | Ditolak `403` (menunggu CR-003 penuh) |
