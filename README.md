<div align="center">

# SMK TIARA NUSA ONE

### Integrated School Management System

Ekosistem aplikasi digital untuk pengelolaan administrasi, akademik, kesiswaan, asesmen karier, dan monitoring sekolah

[![Humanis Insight](https://img.shields.io/badge/Humanis_Insight-Pusat_Integrasi-123568?style=for-the-badge)](https://humanis-insight-smktn.vercel.app)
[![Portal](https://img.shields.io/badge/Portal-7_Aplikasi-1F5C99?style=for-the-badge)](#ekosistem-aplikasi)
[![SSO](https://img.shields.io/badge/Access-SSO_%26_RBAC-0F766E?style=for-the-badge)](#autentikasi-dan-otorisasi)
[![Database](https://img.shields.io/badge/Database-PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](#arsitektur-sistem)

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-087EA4?style=flat-square&logo=react&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-238636?style=flat-square&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

[Aplikasi](#ekosistem-aplikasi) · [Arsitektur](#arsitektur-sistem) · [Pengembangan](#memulai-pengembangan) · [Pengujian](#pengujian-dan-quality-assurance) · [Kontribusi](#kontribusi)

</div>

---

## Tentang Proyek

SMK Tiara Nusa One merupakan ekosistem aplikasi manajemen sekolah yang dikembangkan secara modular untuk mendukung kebutuhan operasional setiap unit kerja, dengan **Humanis Insight** sebagai pusat autentikasi, navigasi lintas aplikasi, integrasi laporan, dan monitoring sekolah

Pengembangan sistem berfokus pada:

- Digitalisasi administrasi dan operasional sekolah
- Integrasi data antarbidang
- Single Sign-On (SSO)
- Role-Based Access Control (RBAC)
- Konsistensi dan keamanan database
- Monitoring dan pelaporan terpusat
- Modernisasi aplikasi legacy
- Pengembangan sistem yang modular dan mudah dipelihara

## Ekosistem Aplikasi

| Aplikasi | Fungsi Utama | Source Code | Website |
| :--- | :--- | :--- | :---: |
| ![Humanis](https://img.shields.io/badge/Humanis_Insight-123568?style=flat-square) | Dashboard kepala sekolah, monitoring, SSO dan RBAC | [Repository](https://github.com/dzakysyam/Humanis-Insight-2026-2027) | [Live](https://humanis-insight-smktn.vercel.app) |
| ![Sentra](https://img.shields.io/badge/SENTRA_TU-0F766E?style=flat-square) | Administrasi Tata Usaha, surat, keuangan, arsip dan laporan | [sentra-tu](sentra-tu/) | [Live](https://sentra-tu-smktn.vercel.app) |
| ![Tracer](https://img.shields.io/badge/Tracer_Study-16803D?style=flat-square) | Pendataan alumni, penelusuran lulusan dan verifikasi data | [tracer-study](tracer-study/) | [Live](https://tracer-study-smktn.vercel.app) |
| ![E-Point](https://img.shields.io/badge/E--Point-B58C36?style=flat-square) | Master data siswa dan pengelolaan poin kedisiplinan | [epoint-v2](epoint-v2/) | [Live](https://epoint-smktn.vercel.app) |
| ![RIASEC](https://img.shields.io/badge/RIASEC-14532D?style=flat-square) | Asesmen minat, bakat dan pemetaan karier | [riasec-v2](riasec-v2/) | [Live](https://riasec-smktn.vercel.app) |
| ![PRESTA](https://img.shields.io/badge/PRESTA-2563EB?style=flat-square) | Presensi siswa dan verifikasi kehadiran | [presta-v2](presta-v2/) | [Live](https://presta-smktn.vercel.app) |
| ![eRapor](https://img.shields.io/badge/eRapor-4F46E5?style=flat-square) | Data akademik, penilaian, leger dan rapor | [eraport-v2](eraport-v2/) | [Live](https://eraport-smktn.vercel.app) |

Ketujuh portal merupakan bagian dari ekosistem SMK Tiara Nusa One. Humanis Insight dikelola dalam repositori terpisah, sedangkan enam aplikasi bidang dikelola melalui repositori ini

SPMB dan aplikasi PHP sebelumnya tetap menjadi bagian dari inventaris sistem legacy sampai status migrasinya dikonfirmasi

---

## Fitur Utama

| Bidang | Kapabilitas |
| :--- | :--- |
| **School Management** | Dashboard kepala sekolah, monitoring dan laporan lintas bidang |
| **Identity & Access Management** | Single Sign-On, RBAC dan manajemen pengguna |
| **Student Management** | CRUD siswa, impor CSV/XLSX, validasi NIS, kelas dan status |
| **Data Synchronization** | Persistent outbox, idempotent event, retry dan monitoring |
| **Administration** | Surat, administrasi Tata Usaha, arsip dan laporan |
| **Academic Management** | Kelas, wali kelas, pengampu, mata pelajaran, nilai dan rapor |
| **Student Affairs** | Presensi, kedisiplinan dan asesmen minat karier |
| **Alumni Management** | Pendataan lulusan, verifikasi dan pelaporan alumni |
| **User Experience** | Responsive layout, skeleton loading, empty state dan error handling |

Cakupan operasional setiap fitur mengikuti implementasi dan dokumentasi masing-masing aplikasi

## Technology Stack

### Frontend

![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![CSS](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)

### Backend & Database

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Neon](https://img.shields.io/badge/Neon-00E599?style=for-the-badge&logoColor=black)

### Infrastructure & Development

![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![Git](https://img.shields.io/badge/Git-F05032?style=for-the-badge&logo=git&logoColor=white)
![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)
![npm](https://img.shields.io/badge/npm-CB3837?style=for-the-badge&logo=npm&logoColor=white)

Teknologi dan dependensi spesifik dapat berbeda pada setiap aplikasi

---

## Arsitektur Sistem

```mermaid
flowchart TB
    U["Pengguna Sekolah"] --> H["Humanis Insight<br/>SSO · RBAC · Monitoring"]

    H --> TU["SENTRA TU"]
    H --> TR["Tracer Study"]
    H --> EP["E-Point"]
    H --> RI["RIASEC"]
    H --> PR["PRESTA"]
    H --> ER["eRapor"]

    EP --> O["Master Siswa<br/>Persistent Sync Outbox"]

    O -.->|Student Sync| TU
    O -.->|Student Sync| RI
    O -.->|Student Sync| PR
    O -.->|Student Sync| ER

    classDef central fill:#123568,color:#ffffff,stroke:#1F5C99
    classDef portal fill:#E3EEF9,color:#123568,stroke:#477EAC
    classDef sync fill:#0F766E,color:#ffffff,stroke:#0F766E

    class H central
    class TU,TR,EP,RI,PR,ER portal
    class O sync
```

### Prinsip Arsitektur

- Modular application architecture
- Independent application deployment
- Centralized authentication
- Server-side authorization
- Persistent database storage
- Event-driven student synchronization
- Separation of application responsibilities
- Maintainability and data integrity

Humanis Insight berfungsi sebagai portal pusat, sedangkan setiap aplikasi bidang memiliki tanggung jawab operasional dan validasi akses masing-masing

Diagram merupakan gambaran hubungan logis antarportal, bukan representasi lengkap infrastruktur fisik dan skema database produksi

## Sinkronisasi Data Siswa

E-Point berfungsi sebagai pusat pengelolaan master siswa berdasarkan implementasi sinkronisasi sistem yang telah dilaporkan

```mermaid
flowchart LR
    A["Create / Update Siswa"] --> B["Validasi Data"]
    B --> C["Database Transaction"]
    C --> D["Persistent Outbox"]
    D --> E["Sync Processor"]

    E --> F["eRapor"]
    E --> G["PRESTA"]
    E --> H["RIASEC"]
    E --> I["SENTRA TU"]

    E --> J["Sync Status"]
    J --> K["Retry jika gagal"]

    classDef source fill:#123568,color:#ffffff
    classDef process fill:#0F766E,color:#ffffff
    classDef target fill:#E3EEF9,color:#123568

    class A source
    class B,C,D,E process
    class F,G,H,I target
```

### Data Integrity

- ID siswa yang stabil
- Validasi NIS dan identitas siswa
- Pencegahan duplikasi data
- Validasi kolom wajib dan foreign key
- Transaksi database atomik
- Idempotensi event
- Pengurutan perubahan data
- Retry dan pencatatan kegagalan sinkronisasi
- Pelestarian histori akademik
- Dukungan sinkronisasi penuh

Mekanisme sinkronisasi menggunakan event, persistent outbox, dan retry. Latensi aktual mengikuti mekanisme pemrosesan yang digunakan

---

## Autentikasi dan Otorisasi

Humanis Insight menyediakan pusat autentikasi dan akses lintas portal

Setiap aplikasi tetap melakukan validasi sesi, identitas, role, cakupan data, dan izin pengguna pada sisi server

### Role-Based Access Control

| Role | Cakupan Umum |
| :--- | :--- |
| `ADMIN_IT` | Administrasi sistem, akun, konfigurasi dan integrasi |
| `KEPALA_SEKOLAH` | Monitoring sekolah, laporan dan persetujuan |
| `TATA_USAHA` | Administrasi dan pengelolaan portal sesuai izin |
| `GURU` | Pengelolaan tugas akademik sesuai penugasan |
| `WALI_KELAS` | Pengelolaan dan verifikasi data kelas |
| `BK` | Asesmen dan pendampingan siswa |
| `SISWA` | Akses fitur dan data pribadi yang diizinkan |

> [!IMPORTANT]
> Hak akses aktual mengikuti matriks RBAC masing-masing aplikasi. Tidak seluruh role memiliki akses yang sama terhadap setiap portal

### Security Principles

- Server-side session validation
- Least privilege access
- Role and permission validation
- Student data isolation
- Secure environment configuration
- Protected integration endpoints
- Input validation
- Audit activity
- Protection of personally identifiable information

---

## Struktur Repositori

```text
smktiaranusaappsV2/
│
├── sentra-tu/
│   └── Administrasi Tata Usaha
│
├── tracer-study/
│   └── Pendataan dan penelusuran alumni
│
├── epoint-v2/
│   └── Master siswa dan kedisiplinan
│
├── riasec-v2/
│   └── Asesmen minat dan pemetaan karier
│
├── presta-v2/
│   └── Presensi siswa
│
├── eraport-v2/
│   └── Manajemen akademik dan rapor
│
├── migration/
│   └── Dokumentasi migrasi
│
└── README.md
```

### Related Repository

```text
Humanis-Insight-2026-2027/
└── Central Authentication, Monitoring and Integration
```

[![Humanis Insight Repository](https://img.shields.io/badge/GitHub-Humanis_Insight-181717?style=for-the-badge&logo=github)](https://github.com/dzakysyam/Humanis-Insight-2026-2027)

Struktur tersebut menampilkan direktori aplikasi utama, bukan seluruh file, konfigurasi, dan kode legacy dalam repositori

---

## Memulai Pengembangan

### Prasyarat

- Git
- Node.js sesuai versi aplikasi
- npm
- PostgreSQL untuk lingkungan pengembangan
- Akses repositori
- Konfigurasi autentikasi dan integrasi yang sesuai

### 1. Clone Repository

```bash
git clone https://github.com/dzakysyam/smktiaranusaappsV2.git
cd smktiaranusaappsV2
```

Untuk pengembangan Humanis Insight:

```bash
git clone https://github.com/dzakysyam/Humanis-Insight-2026-2027.git
```

### 2. Update Repository

Apabila repositori sudah tersedia:

```bash
git status -sb
git pull --ff-only origin main
```

Pastikan perubahan lokal sudah diperiksa sebelum melakukan pull

### 3. Pilih Aplikasi

Contoh pengembangan eRapor:

```bash
cd eraport-v2
npm ci
npm run
```

Direktori aplikasi lain:

| Aplikasi | Direktori |
| :--- | :--- |
| SENTRA TU | `sentra-tu/` |
| Tracer Study | `tracer-study/` |
| E-Point | `epoint-v2/` |
| RIASEC | `riasec-v2/` |
| PRESTA | `presta-v2/` |
| eRapor | `eraport-v2/` |

Gunakan `npm ci` apabila tersedia `package-lock.json`. Periksa script pada `package.json` masing-masing aplikasi sebelum menjalankan perintah development dan database

### 4. Environment Configuration

Gunakan dokumentasi aplikasi atau `.env.example` apabila tersedia

| Konfigurasi | Keterangan |
| :--- | :--- |
| Database | Koneksi PostgreSQL |
| Application Origin | URL aplikasi development atau production |
| Authentication | Konfigurasi autentikasi |
| Session | Validasi dan keamanan sesi |
| Integration | URL dan autentikasi layanan antarportal |
| Runtime | Konfigurasi lingkungan aplikasi |

> [!CAUTION]
> Jangan menggunakan database produksi sebagai database pengembangan atau pengujian. Jangan menyimpan kredensial, token, password, secret, maupun isi `.env` dalam repositori

### 5. Database Setup

Jalankan perintah generate dan migrasi sesuai script masing-masing aplikasi

- Gunakan database khusus development
- Periksa koneksi database sebelum migrasi
- Jalankan seed hanya pada database development atau testing
- Lakukan backup sebelum migrasi produksi
- Validasi hasil migrasi dan integritas relasi

### 6. Run Application

```bash
npm run dev
```

Gunakan URL localhost yang ditampilkan pada terminal

---

## Pengujian dan Quality Assurance

Pengujian dilakukan pada level aplikasi, integrasi, database dan antarmuka pengguna

| Testing Area | Scope |
| :--- | :--- |
| **Unit Testing** | Business logic dan fungsi individual |
| **Integration Testing** | API, database dan komunikasi antarportal |
| **Functional Testing** | Validasi kebutuhan dan alur operasional |
| **Regression Testing** | Validasi fitur setelah perubahan |
| **Database Testing** | Integritas data, duplikasi dan foreign key |
| **Security Testing** | Autentikasi, RBAC dan validasi akses |
| **UI/UX Testing** | Responsive layout, skeleton dan interaksi |
| **End-to-End Testing** | Alur pengguna dan SSO lintas portal |

### Quality Checks

Contoh perintah sesuai script yang tersedia pada aplikasi:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

### Production Verification

- Validasi commit pada deployment
- Pemeriksaan health endpoint
- Verifikasi autentikasi dan RBAC
- Pemeriksaan integrasi database
- Validasi sinkronisasi siswa
- Browser testing
- Responsive testing
- Pemeriksaan console error
- Verifikasi error handling

> [!WARNING]
> Status deployment READY tidak membuktikan seluruh fitur telah lulus pengujian fungsional. Setiap fitur operasional membutuhkan bukti pengujian yang relevan

> [!CAUTION]
> Pengujian yang menulis data harus menggunakan database terisolasi. Jangan menambahkan siswa sintetis ke database sekolah hanya untuk melakukan pengujian

---

## Migrasi dan Privasi Data

Migrasi dilakukan untuk mempertahankan informasi penting dari aplikasi legacy tanpa mengorbankan integritas data dan keamanan sistem baru

### Migration Workflow

```mermaid
flowchart LR
    A["Legacy Database"] --> B["Audit & Mapping"]
    B --> C["Backup"]
    C --> D["Dry Run"]
    D --> E["Migration"]
    E --> F["Data Validation"]
    F --> G["Production Verification"]

    classDef source fill:#123568,color:#ffffff
    classDef process fill:#E3EEF9,color:#123568
    classDef final fill:#0F766E,color:#ffffff

    class A source
    class B,C,D,E,F process
    class G final
```

### Migration Principles

- Pencocokan identitas melalui kunci resmi
- Validasi siswa, guru, kelas dan mata pelajaran
- Pencegahan duplikasi
- Validasi kolom wajib
- Validasi foreign key
- Pemeliharaan riwayat akademik
- Perlindungan nilai yang sudah final
- Backup dan rollback
- Rekonsiliasi pascamigrasi

Data yang kosong atau belum terkonfirmasi tidak boleh digantikan dengan identitas maupun nilai sintetis

---

## Dokumentasi Teknis

Dokumentasi proyek mengikuti struktur dan kebutuhan masing-masing aplikasi

| Dokumentasi | Keterangan |
| :--- | :--- |
| PRD | Product Requirements Document |
| SRS | Software Requirements Specification |
| Database Schema | Struktur dan relasi database |
| API Documentation | Kontrak endpoint dan integrasi |
| RBAC Matrix | Hak akses pengguna |
| Migration Documentation | Inventaris dan pemetaan sistem legacy |
| Test Plan | Strategi dan skenario pengujian |
| Deployment Guide | Konfigurasi release dan deployment |

Dokumentasi legacy seperti `prd.md` dan folder `migration/` dapat digunakan setelah relevansi dan lokasi file diverifikasi

---

## Kontribusi

Pengembangan dilakukan melalui branch terpisah dan Pull Request sesuai kebijakan tim

### Development Workflow

```mermaid
flowchart LR
    A["Issue"] --> B["Feature Branch"]
    B --> C["Development"]
    C --> D["Testing"]
    D --> E["Pull Request"]
    E --> F["Code Review"]
    F --> G["Merge"]
    G --> H["Deploy"]

    classDef stage fill:#E3EEF9,color:#123568
    classDef final fill:#0F766E,color:#ffffff

    class A,B,C,D,E,F,G stage
    class H final
```

### Membuat Branch

```bash
git switch main
git pull --ff-only origin main
git switch -c feat/nama-fitur
```

### Commit Perubahan

```bash
git status -sb
git add path/file-yang-diubah
git diff --cached --name-only
git diff --cached --check
git commit -m "feat: implement student management"
git push -u origin feat/nama-fitur
```

### Commit Convention

| Prefix | Penggunaan |
| :--- | :--- |
| `feat` | Penambahan fitur |
| `fix` | Perbaikan bug |
| `refactor` | Perbaikan struktur kode |
| `docs` | Perubahan dokumentasi |
| `test` | Penambahan atau perbaikan pengujian |
| `perf` | Optimasi performa |
| `style` | Perubahan format atau styling |
| `chore` | Pemeliharaan proyek |
| `ci` | Perubahan CI/CD |

### Contribution Guidelines

- Kerjakan perubahan sesuai cakupan aplikasi
- Hindari perubahan pada file yang tidak relevan
- Jalankan pengujian sebelum mengajukan Pull Request
- Pastikan remote dan branch tujuan benar
- Jangan menimpa pekerjaan kontributor lain
- Sertakan deskripsi dan bukti pengujian
- Pantau deployment setelah merge

> [!CAUTION]
> File `.env`, kredensial, database dump, data pribadi siswa, hasil build, `node_modules`, dan konfigurasi lokal sensitif tidak boleh masuk ke repositori

---

## Deployment

Deployment menggunakan proyek Vercel yang telah dikonfigurasi untuk setiap aplikasi

| Repositori | Cakupan Deployment |
| :--- | :--- |
| [smktiaranusaappsV2](https://github.com/dzakysyam/smktiaranusaappsV2) | SENTRA TU, Tracer Study, E-Point, RIASEC, PRESTA dan eRapor |
| [Humanis-Insight-2026-2027](https://github.com/dzakysyam/Humanis-Insight-2026-2027) | Humanis Insight |

Setiap release perlu memastikan:

- Build berhasil
- Konfigurasi environment tersedia
- Database dapat diakses
- Migrasi skema kompatibel
- Integrasi antarportal berjalan
- RBAC tetap sesuai
- Fitur terdampak telah diverifikasi

---

## Project Activity

<div align="center">

![Last Commit](https://img.shields.io/github/last-commit/dzakysyam/smktiaranusaappsV2?style=for-the-badge&color=123568)
![Contributors](https://img.shields.io/github/contributors/dzakysyam/smktiaranusaappsV2?style=for-the-badge&color=0F766E)
![Issues](https://img.shields.io/github/issues/dzakysyam/smktiaranusaappsV2?style=for-the-badge&color=2563EB)
![Pull Requests](https://img.shields.io/github/issues-pr/dzakysyam/smktiaranusaappsV2?style=for-the-badge&color=7C3AED)
![Languages](https://img.shields.io/github/languages/count/dzakysyam/smktiaranusaappsV2?style=for-the-badge&color=B58C36)

[![Repository Activity](https://img.shields.io/badge/View-Repository_Activity-181717?style=for-the-badge&logo=github)](https://github.com/dzakysyam/smktiaranusaappsV2/activity)

### Contributors

<a href="https://github.com/dzakysyam/smktiaranusaappsV2/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=dzakysyam/smktiaranusaappsV2" alt="Project Contributors" />
</a>

</div>

---

<div align="center">

## SMK TIARA NUSA ONe

**Integrated School Management System**

Designed to support integrated, secure and maintainable school operations

[![Humanis Insight](https://img.shields.io/badge/Humanis_Insight-123568?style=for-the-badge)](https://humanis-insight-smktn.vercel.app)
[![Source Code](https://img.shields.io/badge/Source_Code-181717?style=for-the-badge&logo=github)](https://github.com/dzakysyam/smktiaranusaappsV2)

Developed collaboratively for SMK Tiara Nusa

</div>
