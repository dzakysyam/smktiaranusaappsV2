# CR-003 — Akses modul eRapor untuk Admin, Kepala Sekolah, dan Siswa

Status: **DIAJUKAN, belum disetujui sekolah.** Belum ada perubahan di repo Humanis.

## Kondisi sekarang

`Humanis-Insight-2026-2027/backend/src/domain/identity/module-access-matrix.ts` (disahkan 20 Nov 2026):
ERAPORT hanya ada pada `BK` dan `GURU`. Komentar di berkas itu meminta Kepala Sekolah dan Admin tidak ditambahkan
tanpa persetujuan sekolah. `SISWA` saat ini hanya punya `PRESTA` (CR-002).

## Usulan

| Peran | Tambah ERAPORT | Yang bisa dilakukan di eRapor |
|---|---|---|
| ADMIN | Ya | Menetapkan ambang KKM/KKTP per mapel, melihat kelengkapan dan kesiapan rapor seluruh kelas, mencatat ujian |
| KEPALA_SEKOLAH | Ya | Melihat capaian dan klasemen seluruh sekolah, meninjau rapor kelas (minta revisi / setujui) |
| SISWA | Ya | Melihat rapor miliknya setelah terbit, podium 3 besar kelas + posisi sendiri (BELUM RESMI), kalender |

## Keputusan yang masih dibutuhkan

1. Persetujuan tiga baris di atas.
2. Cakupan BK di eRapor (sekarang: lihat saja + penanggung jawab tindak lanjut bila ditunjuk).
3. Pengesahan rumus klasemen dan apakah siswa boleh melihat nama 3 besar (keputusan 19 Des 2026 dari PM: boleh,
   menunggu izin sekolah).
4. SOP alur rapor (guru → wali → Kepala Sekolah → terbit).

## Langkah setelah disetujui

1. Humanis: tambahkan `ERAPORT` ke `ADMIN`, `KEPALA_SEKOLAH`, `SISWA` pada `MODULE_ACCESS_MATRIX`, sesuaikan
   `CONFIRMED_MODULE_GRANT_COUNT` dan uji `module-access-matrix.test.ts`.
2. Humanis (terpisah, untuk foto profil): tambahkan `'eraport-v2': 'ERAPORT'` ke `SERVICE_SUBJECT_SOURCES`.
3. eRapor: set `ERAPORT_CR003_DISETUJUI=1`.
