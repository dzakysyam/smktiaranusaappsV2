# CR-003 — Akses modul eRapor untuk Admin, Kepala Sekolah, dan Siswa

Status: **DISETUJUI PARSIAL (20 Des 2026).**
- `KEPALA_SEKOLAH` -> `ERAPORT`: **DISETUJUI** untuk monitoring (diaktifkan pada `Humanis-Insight` dan `eraport-v2`).
- `ADMIN` dan `SISWA` -> `ERAPORT`: **masih menunggu persetujuan sekolah** (tetap ditutup oleh `ERAPORT_CR003_DISETUJUI`).

## Kondisi sekarang

`Humanis-Insight/backend/src/domain/identity/module-access-matrix.ts` (diperbarui 20 Des 2026):
`ERAPORT` tersedia untuk `KEPALA_SEKOLAH` (monitoring), `BK`, dan `GURU`.
`ADMIN` dan `SISWA` belum ditambahkan sampai disetujui sekolah (`SISWA` saat ini hanya punya `PRESTA`, CR-002).

## Usulan

| Peran | Tambah ERAPORT | Status | Yang bisa dilakukan di eRapor |
|---|---|---|---|
| KEPALA_SEKOLAH | Ya | **Disetujui (20 Des 2026)** | Melihat capaian dan klasemen seluruh sekolah, meninjau rapor kelas (minta revisi / setujui), monitoring feedback, leger, dan laporan terbit |
| ADMIN | Ya | Menunggu sekolah | Menetapkan ambang KKM/KKTP per mapel, melihat kelengkapan dan kesiapan rapor seluruh kelas, mencatat ujian |
| SISWA | Ya | Menunggu sekolah | Melihat rapor miliknya setelah terbit, podium 3 besar kelas + posisi sendiri (BELUM RESMI), kalender |

## Keputusan yang masih dibutuhkan

1. Persetujuan sisa dua baris (`ADMIN` dan `SISWA`).
2. Cakupan BK di eRapor (sekarang: lihat saja + penanggung jawab tindak lanjut bila ditunjuk).
3. Pengesahan rumus klasemen dan apakah siswa boleh melihat nama 3 besar (keputusan 19 Des 2026 dari PM: boleh,
   menunggu izin sekolah).
4. SOP alur rapor (guru → wali → Kepala Sekolah → terbit).

## Langkah setelah disetujui penuh (`ADMIN` & `SISWA`)

1. Humanis: tambahkan `ERAPORT` ke `ADMIN` dan `SISWA` pada `MODULE_ACCESS_MATRIX`, sesuaikan
   `CONFIRMED_MODULE_GRANT_COUNT` dan uji `module-access-matrix.test.ts`.
2. Humanis (foto profil): `'eraport-v2': 'ERAPORT'` sudah terdaftar di `SERVICE_SUBJECT_SOURCES` pada repo aktif `Humanis-Insight`.
3. eRapor: set `ERAPORT_CR003_DISETUJUI=1`.
