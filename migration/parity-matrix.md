# Matriks Paritas Migrasi Ekosistem SMK Tiara Nusa One

Dokumen ini memetakan seluruh aplikasi yang diinventarisasi pada repository `smktiaranusaapp` dan `Humanis-Insight` terhadap target arsitektur terstandarisasi (Node.js, TypeScript, Next.js App Router, React, Prisma, PostgreSQL/Supabase, OIDC SSO terpusat, dan kontrak integrasi laporan berversi).

Prinsip wajib:
- Pertahankan perilaku bisnis, perhitungan, makna data, format laporan, dan alur pengguna yang sah.
- Jangan mempertahankan kerentanan lama (password plaintext, SQL injection, hapus lewat GET, admin tanpa cek role, kredensial hardcoded).
- Jangan menghapus folder PHP legacy sebelum verifikasi paritas dan rencana rollback disetujui sekolah.
- Aturan bisnis yang ambigu ditandai eksplisit sebagai **Menunggu Keputusan Sekolah**.

---

## Ringkasan Kepemilikan Skema Database (Supabase / PostgreSQL)

| Aplikasi | Repository | Skema PostgreSQL | Role DB Least-Privilege | Status Implementasi |
| --- | --- | --- | --- | --- |
| Humanis Insight (Portal & Kinerja Guru) | `Humanis-Insight` | `humanis` | `humanis_app` | Aktif dikembangkan (Prisma 7 + PostgreSQL + OIDC IdP & Inbox Bidang) |
| SENTRA (Tata Usaha) | `smktiaranusaapp/sentra-tu` | `sentra` | `sentra_app` | Aktif dikembangkan (Prisma 6 + PostgreSQL + Keuangan + Surat + Laporan + Outbox/Inbox) |
| Tracer Study (Alumni) | `smktiaranusaapp/tracer-study` | `tracer` | `tracer_app` | Aktif dikembangkan (Next.js 16 + Prisma/PostgreSQL + OIDC + Push Agregat) |
| E-Point (Kedisiplinan & Prestasi) | `smktiaranusaapp/epoint-app` (ref: `epoint.smktiaranusa.sch.id`) | `epoint` | `domain_app` | Migrasi bertahap (modul modern + tes perilaku; PHP lama dipertahankan untuk rollback) |
| Presta (Presensi Harian) | `smktiaranusaapp/presta-app` (ref: `presta`) | `presta` | `domain_app` | Migrasi bertahap (modul modern + tes perilaku; PHP lama dipertahankan untuk rollback) |
| RIASEC (Minat & Bakat) | `smktiaranusaapp/riasec-app` (ref: `riasec.smktiaranusa.sch.id`) | `riasec` | `domain_app` | Migrasi bertahap (modul modern + tes perilaku; PHP lama dipertahankan untuk rollback) |
| E-Raport (Akademik) | `smktiaranusaapp/eraport-app` (ref: `eraport.smktiaranusa.sch.id`) | `eraport` | `domain_app` | Migrasi bertahap (modul modern + tes perilaku; PHP lama dipertahankan untuk rollback) |
| SPMB (Penerimaan Murid Baru + TPA) | `smktiaranusaapp/spmb-app` (ref: `spmb.smktiaranusa.sch.id`) | `spmb` | `domain_app` | Migrasi bertahap (modul modern + tes perilaku; Laravel lama dipertahankan untuk rollback) |

---

## 1. Humanis Insight (Legacy `humanis-insight` PHP -> `Humanis-Insight` Next.js)

| Kemampuan Lama | Implementasi Baru | Perbaikan Keamanan / Arsitektur | Uji Penerimaan | Catatan / Keputusan Sekolah |
| --- | --- | --- | --- | --- |
| Login username/bcrypt lokal + PHP session | Login NIP/NISN scrypt + OIDC Authorization Code + PKCE (`S256`) + JWKS RS256 + sesi PostgreSQL + rate limiting DB | Hapus dump SQL & natural-key FK; tambah CSRF, rate limit per-akun & per-IP, revocation durabel | `backend/tests/http/sso-rbac.test.ts`, `backend/tests/http/oidc-sso.test.ts` | Penetapan IdP final (Supabase OAuth Server vs IdP sekolah) |
| 4 role (`Kepala Sekolah`, `Wakil Kepala`, `Guru/PIC`, `Operator`) | 6 role inti (`KEPALA_SEKOLAH`, `ADMIN`, `BK`, `GURU`, `TATA_USAHA`, `SISWA`) dengan isolasi penuh role `SISWA` | Otorisasi server per endpoint & record | `backend/tests/authorization/*.test.ts` | Peran `WAKASEK` menunggu konfirmasi sekolah |
| Master Bidang, Master KPI, Periode, Profil Sekolah | CRUD penuh di `/api/v1/humanis/*` & UI modal + persistensi PostgreSQL | Validasi Zod + audit log server | `backend/tests/http/humanis-workflow.test.ts`, `backend/tests/persistence/postgres.test.ts` | Daftar final 9 modul pelaporan menunggu pengesahan |
| Pelaporan progres PIC (25/50/75/100%), 7 nilai HUMANIS, review Kepala Sekolah | `/api/v1/humanis/submissions` & `/review` + `HumanisWorkspace` + PostgreSQL | Cek kepemilikan `kpi.picUserId === user.id`; hanya `KEPALA_SEKOLAH` boleh validasi | `backend/tests/http/humanis-workflow.test.ts` | Integrasi upload bukti ke Supabase Storage privat (signed URL) menggantikan Google Drive OAuth lama |
| Ekspor/Impor Excel & Cetak | Ekspor CSV/Excel + cetak browser; PowerPoint opsional | Guard role server pada semua aksi impor/ekspor | Uji integrasi & browser | Format final ekspor PowerPoint menunggu keputusan sekolah |
| Monitoring lintas bidang (baru) | Inbox snapshot berversi `/api/v1/integrations/reports/...` + review Kepala Sekolah -> callback terkonfirmasi ke aplikasi bidang | Service-to-service RS256 JWT (`service+jwt`), idempotency, conflict 409, state `PENDING/CONFIRMED/FAILED/NEEDS_RECONCILIATION` | `backend/tests/http/field-reports.test.ts` + uji lintas repo Humanis <-> SENTRA | SLA kedaluwarsa laporan & daftar metrik wajib per bidang |

---

## 2. SENTRA / Tata Usaha (`sentra-tu`, Greenfield)

| Kemampuan | Implementasi | Perbaikan Keamanan / Reliabilitas | Uji Penerimaan | Catatan / Keputusan Sekolah |
| --- | --- | --- | --- | --- |
| Login SSO OIDC Auth Code + PKCE | `/api/auth/login`, `/api/auth/callback`, `/api/auth/logout` | Tambah verifikasi `nonce`, CSRF pada `POST /api/auth/logout`, hapus `api/__probe`, perbaiki cache promise OIDC & singleton Prisma | `tests/oidc-auth.test.ts`, `tests/probe-access.test.ts`, E2E Humanis <-> SENTRA | Mapping role final dari IdP sekolah |
| Surat keluar (draft -> submit -> verify) + audit | `/api/letters/*`, `OutgoingLetter`, `LetterEvent` (Serializable) | Pemisahan tugas (SoD: pembuat tidak boleh memverifikasi sendiri) | `tests/workflow.test.ts`, `tests/database.test.ts` | Format nomor surat, surat masuk, disposisi, arsip menyusul |
| Keuangan siswa (SPP, SPMB, Tahunan), pembayaran manual, verifikasi, tolak, batal, koreksi, rekap bulanan/semester | `/api/finance/*`, `StudentCharge`, `StudentPayment`, `FinanceAudit` | Pembayaran `PENDING` tidak mengurangi sisa; SoD pencatat vs verifikator; feature flag `FINANCE_MANUAL_ENTRY_ENABLED`; `studentRef` opaque | `tests/finance.test.ts`, `tests/finance-database.test.ts`, `tests/finance-route.test.ts` | Tarif resmi, sumber master siswa, aturan refund/pembayaran sebagian menunggu keputusan sekolah |
| Laporan TU berversi + Outbox + Callback keputusan Humanis | `/api/reports/*`, `/api/integration/outbox`, `/api/integration/decisions` | Service JWT RS256, `redirect: "error"`, retry backoff + jitter + cap, cache JWKS, mapping error 401/400, update summary sebelum resubmit revisi | `tests/report-delivery.test.ts`, `tests/integration-e2e.test.ts` | Jadwal pengiriman otomatis & SLA |

---

## 3. Tracer Study (`tracer-study`)

| Kemampuan | Implementasi | Perbaikan Keamanan / Arsitektur | Uji Penerimaan | Catatan / Keputusan Sekolah |
| --- | --- | --- | --- | --- |
| Manajemen data alumni (`alumniId` stabil), impor massal hingga 200 lulusan, verifikasi BK, self-update via token + consent | Next.js 16 + Prisma + PostgreSQL skema `tracer` + OIDC SSO (BK, Kepala Sekolah, Siswa) | Hapus `updateToken` dari respons read-only Kepala Sekolah; proteksi `/api/v1/summary` dengan service/session auth; cookie `secure` di prod; persistensi PostgreSQL menggantikan `Map` | `tracer-study/tests/tracer.test.ts` | Sumber otoritatif jumlah lulusan per angkatan & kebijakan retensi data |
| Ringkasan agregat non-PII & push ke Humanis | `computeTracerSummary` (pisahkan `BELUM_DIKETAHUI` vs `BELUM_BEKERJA_KULIAH`, pembagi nol = `null`) + push RS256 Service JWT ke Humanis | Hilangkan hardcoded static key & period statis; validasi receipt `acceptedVersion` | `tracer-study/tests/tracer.test.ts` + E2E ke Humanis | Formula resmi persentase menunggu pengesahan |

---

## 4. E-Point (`epoint.smktiaranusa.sch.id` -> `epoint-app`)

| Kemampuan Lama | Implementasi Target (`epoint-app`) | Perbaikan Keamanan | Uji Penerimaan | Keputusan Sekolah |
| --- | --- | --- | --- | --- |
| Skor poin awal `100` (`100 - pelanggaran + prestasi`), predikat (`>=90` Sangat Baik, `>=75` Baik, `>=50` Cukup, `<50` Perlu Pembinaan) | Domain engine TypeScript murni + Prisma PostgreSQL (`epoint`) | Hapus `password_plain`, kredensial hardcoded `config.php`, raw SQL, GET delete (`hapus_riwayat.php`), open redirect, dan `CURLOPT_SSL_VERIFYPEER=false` | Unit & API test perhitungan skor, predikat, RBAC 6 role | Penyelarasan izin role `OSIS` & integrasi bot Telegram |
| Input pelanggaran/prestasi, riwayat per siswa, kenaikan kelas, arsip alumni, impor/ekspor CSV/XLSX | API `/api/v1/*` + OIDC SSO + CSRF + audit log + push agregat non-PII ke Humanis | Otorisasi server per role (`admin`, `guru_bk`, `wali_kelas`, `guru`, `kepala_sekolah`, `osis`) | Tes positif & negatif per role + tes impor/ekspor | Batas data agregat yang dikirim ke Humanis |

---

## 5. Presta (`presta` -> `presta-app`)

| Kemampuan Lama | Implementasi Target (`presta-app`) | Perbaikan Keamanan | Uji Penerimaan | Keputusan Sekolah |
| --- | --- | --- | --- | --- |
| Presensi harian 3 tingkat (`draft` -> `sekretaris` -> `guru`/wali kelas -> `piket`/`selesai`), batas terlambat `07:10:00`, jam per hari (`pengaturan_jam_presensi`) | Domain state machine TypeScript + Prisma PostgreSQL (`presta`) + unique `(studentId, date)` & `(classId, date)` | Tutup endpoint tanpa auth (`SimpanController`, `AutosaveController`), tambah cek kepemilikan kelas (`sekretaris`/`wali_kelas`), hapus GET delete, perbaiki skema `pengaturan_jam_presensi` yang hilang | Tes transisi 3 tingkat, penolakan lintas kelas (IDOR), batas jam terlambat | Jam efektif per hari & aturan perubahan setelah finalisasi piket |
| Rekap harian/bulanan & ekspor | API rekap + CSV/XLSX + push snapshot kehadiran agregat ke Humanis | Otorisasi server & audit trail | Tes agregasi & RBAC | Format cetak PDF resmi |

---

## 6. RIASEC (`riasec.smktiaranusa.sch.id` -> `riasec-app`)

| Kemampuan Lama | Implementasi Target (`riasec-app`) | Perbaikan Keamanan | Uji Penerimaan | Keputusan Sekolah |
| --- | --- | --- | --- | --- |
| Asesmen 3 bagian (40 Minat, 8 Bakat, 36 RIASEC Holland -> top-3 kode Holland) + 5 isian karier, 1 kali pengisian per siswa | Domain scoring engine TypeScript + Prisma PostgreSQL (`riasec`) + AES-256-GCM env-validated untuk NIS | Hapus `.env` dengan `SECRET_KEY` kosong, hapus GET delete (`hapus_siswa.php`), tambah rate limit cek NIS (anti-enumerasi), ganti URL obfuscation dengan otorisasi nyata | Tes perhitungan skor Minat/Bakat/RIASEC & kode Holland, anti-duplikat pengisian, RBAC BK | Kebijakan akses publik siswa (token/OIDC Siswa vs verifikasi NIS) |
| Dashboard BK, master siswa, ekspor jawaban | OIDC SSO role `BK` + ekspor CSV/XLSX + push agregat distribusi Holland ke Humanis | Privasi hasil psikometrik (tidak ada PII ke Humanis) | Tes RBAC & privasi agregat | Retensi data hasil asesmen |

---

## 7. E-Raport (`eraport.smktiaranusa.sch.id` -> `eraport-app`)

| Kemampuan Lama | Implementasi Target (`eraport-app`) | Perbaikan Keamanan | Uji Penerimaan | Keputusan Sekolah |
| --- | --- | --- | --- | --- |
| Nilai akhir mapel (`DECIMAL(5,2)`), KKM/KKTP, absensi semester (`sakit/izin/tanpa_keterangan`), pratinjau & cetak rapor | Domain engine TypeScript + Prisma PostgreSQL (`eraport`) + OIDC SSO (`ADMIN`, `GURU`, `WALI_KELAS` dari relasi kelas) | Hapus `display_errors=1`, hapus fallback kunci AES hardcoded, tambah CSRF, cek MIME & ukuran file upload TTD ke Supabase Storage privat (signed URL), perbaiki bug routing `switch` | Tes perhitungan predikat/KKM, isolasi akses per kelas/mapel, cetak rapor | Format rapor resmi & aturan keabsahan tanda tangan digital |

---

## 8. SPMB (`spmb.smktiaranusa.sch.id` -> `spmb-app`)

| Kemampuan Lama | Implementasi Target (`spmb-app`) | Perbaikan Keamanan | Uji Penerimaan | Keputusan Sekolah |
| --- | --- | --- | --- | --- |
| Pendaftaran calon siswa multi-step, OTP email 6 digit, unggah berkas & bukti bayar, observasi 4 checklist (`formulir/dp/tpa/observasi`), CBT TPA (Matematika, B. Indonesia, B. Inggris) | Aplikasi Next.js + Prisma PostgreSQL (`spmb`) memisahkan auth calon siswa publik (email + OTP + rate limit) dari panitia/verifikator (OIDC SSO pegawai) | **Tutup celah kritis:** guard role ketat di seluruh `/admin/*` (blokir `student`), sesi bertanda tangan untuk CBT TPA (tutup IDOR `/cbt-tpa/exam/{id}`), hapus `/clear-c` & `dd()`, paksa verifikasi OTP sebelum akses form, bukti bayar nominal `0` = `PENDING` bukan lunas | Tes penolakan siswa ke endpoint admin (`403`), tes anti-IDOR ujian TPA, tes scoring TPA & status pembayaran `PENDING` | Transisi data calon siswa diterima -> siswa aktif & pembagian kewenangan pembayaran dengan SENTRA |
