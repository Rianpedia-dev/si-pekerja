# Product Requirements Document (PRD)
# Sistem Web App Pencatatan & Monitoring Pekerjaan

| Atribut | Detail |
| :--- | :--- |
| **Nama Produk** | Sistem Pencatatan & Monitoring Pekerjaan |
| **Versi Dokumen** | v1.0.0 |
| **Tanggal** | 19 Desember 2026 |
| **Status** | Draft — Siap Review Klien & Tim Teknis |
| **Sumber Kebutuhan** | [data.md](./data.md) dan [workflow.md](./workflow.md) |
| **Referensi Teknis** | Dokumentasi terbaru via Context7 MCP (Next.js 16+, Tailwind CSS v4, shadcn/ui v4, Better Auth, PostgreSQL 18+) |

---

## 1. Ringkasan Eksekutif

Aplikasi web ini dibangun untuk memusatkan **pencatatan, pemantauan progres (bobot), pengelolaan batas waktu (masa pelaksanaan), dan pelaporan (Excel & PDF)** seluruh data pekerjaan/proyek.

Sistem melayani dua peran utama (**Admin** dan **User Input / Operator**) dengan alur kerja sederhana: Operator menginput dan memperbarui 10 atribut inti pekerjaan secara berkala, sistem memantau tenggat waktu secara otomatis dan mengirim peringatan **Notifikasi Masa**, sementara Admin memantau **trafik, grafik, dan angka bobot progres** serta mengunduh laporan resmi dalam format **Excel** dan **PDF**.

---

## 2. Latar Belakang, Masalah & Tujuan Produk

### 2.1 Masalah yang Diselesaikan
- Pencatatan manual (spreadsheet terpisah / dokumen fisik) menyulitkan pelacakan **bobot progres**, **realisasi nilai**, dan **bukti gambar**.
- Risiko keterlambatan pekerjaan meningkat karena tidak ada **peringatan otomatis** menjelang akhir masa pelaksanaan.
- Pembuatan rekap laporan untuk pimpinan memakan waktu karena data harus dirapikan ulang ke Excel/PDF.

### 2.2 Tujuan & Indikator Keberhasilan (KPI)
| Tujuan | Indikator Keberhasilan |
| :--- | :--- |
| Sentralisasi data | 100% data pekerjaan tercatat rapi dengan 10 kolom standar dan terdokumentasi di PostgreSQL. |
| Visibilitas progres | Admin dapat melihat grafik trafik, angka total nilai, dan rata-rata bobot progres secara *real-time* di dashboard (< 2 detik muat halaman). |
| Pencegahan keterlambatan | 100% pekerjaan yang mendekati tenggat (H-7 / H-3) atau lewat masa pelaksanaan otomatis muncul pada Notifikasi Masa. |
| Efisiensi pelaporan | Export Excel (`.xlsx`) dan PDF (`.pdf`) selesai dalam < 5 detik sesuai filter aktif. |
| Keamanan akses | Pemisahan hak akses **Admin** vs **User Input** tervalidasi di sisi server (*server-side RBAC*). |

---

## 3. Arsitektur & Tech Stack Terbaru (Referensi Context7 MCP)

Semua pilihan stack dan konvensi berikut mengacu pada dokumentasi terbaru yang diambil melalui **Context7 MCP**.

### 3.1 Stack Utama
| Layer | Teknologi | Versi / Konvensi Terbaru | Peran |
| :--- | :--- | :--- | :--- |
| **Framework Full-Stack** | **Next.js** | **v16+** (App Router, Turbopack, TypeScript default) | SSR/RSC, Server Actions, Route Handlers (`/api/*`), dan `proxy.ts` (menggantikan `middleware.ts`). |
| **Styling** | **Tailwind CSS** | **v4** (`@tailwindcss/postcss`, CSS-first `@import "tailwindcss"`) | Utility-first styling, token tema via `@theme inline` tanpa `tailwind.config.js` legacy. |
| **UI Component System** | **shadcn/ui** | **v4** (`npx shadcn@latest init`, `tw-animate-css`, `shadcn/tailwind.css`, `oklch()`) | Komponen aksesibel (Dialog, Form, Select, Sidebar, Table, Chart, Badge, Toast/Sonner). |
| **Database** | **PostgreSQL** | **v18+** (dukungan native `uuidv7()`) | Penyimpanan relasional untuk data autentikasi, pekerjaan, gambar, riwayat progres, dan notifikasi. |
| **ORM & Migrasi** | **Drizzle ORM** + `drizzle-kit` | Terbaru (`drizzle-orm/node-postgres` / `pg`) | Query type-safe, migrasi SQL terkendali, integrasi resmi dengan Better Auth via `drizzleAdapter`. |
| **Autentikasi & RBAC** | **Better Auth** | Terbaru (`better-auth/next-js`, `admin()` plugin, `createAccessControl`) | Login/session berbasis database, cookie `HttpOnly` via `nextCookies()`, manajemen role & user oleh Admin. |

### 3.2 Library Pendukung yang Direkomendasikan
| Kebutuhan | Library | Alasan |
| :--- | :--- | :--- |
| Validasi Input | `zod` | Validasi skema tunggal (client & server) untuk form pekerjaan, angka rupiah, tanggal, dan bobot. |
| Manajemen Form | `react-hook-form` + `@hookform/resolvers` | Terintegrasi rapi dengan shadcn/ui Form & Zod. |
| Grafik & Trafik | `recharts` (melalui **shadcn/ui `chart`**) | Mendukung Bar, Area, Line, Donut/Pie chart dengan variable warna `--chart-1..5`. |
| Tabel Data Interaktif | `@tanstack/react-table` (melalui **shadcn/ui `table` / Data Table**) | Sorting, filtering, column visibility, dan pagination server-side. |
| Export Excel | `exceljs` | Generate `.xlsx` native di server (styling header, format rupiah `Rp#,##0`, auto-filter, baris total). |
| Export PDF | `@react-pdf/renderer` | Generate `.pdf` langsung di server Route Handler tanpa membutuhkan PrinceXML atau headless browser berat. |
| Format Tanggal | `date-fns` (locale `id`) | Perhitungan sisa hari masa pelaksanaan (H-7, H-3, overdue) dan format tanggal Indonesia. |
| Ikon & Notifikasi UI | `lucide-react` & `sonner` | Ikon konsisten shadcn/ui dan toast feedback. |
| Storage File (Gambar & RAB) | Lokal server (`/storage/uploads` via Route Handler terproteksi) atau S3-compatible (MinIO / Cloudflare R2 / Supabase Storage) | Menyimpan file gambar dokumentasi dan opsional dokumen RAB dengan aman. |

### 3.3 Catatan Arsitektur Penting (Dari Context7 Docs)
1. **Next.js 16 `proxy.ts`**: File proteksi route berada di `src/proxy.ts` (sejajar `src/app/`) menggunakan fungsi `export async function proxy(request: NextRequest)`.
   - Validasi sesi penuh ke database dilakukan di Node.js runtime menggunakan `auth.api.getSession({ headers: await headers() })`.
   - `getSessionCookie()` **tidak boleh** dipakai sebagai satu-satunya proteksi keamanan; tetap lakukan validasi sesi & role di setiap Server Component, Server Action, dan API Route.
2. **Tailwind CSS v4 + shadcn/ui v4**:
   - `postcss.config.mjs` cukup menggunakan plugin `"@tailwindcss/postcss": {}` (tanpa `postcss-import` maupun `autoprefixer`).
   - `globals.css` mengimpor `@import "tailwindcss";`, `@import "tw-animate-css";`, dan `@import "shadcn/tailwind.css";` dengan palet warna `oklch()` serta token `--chart-1..5` dan `--sidebar-*`.
3. **Better Auth + Drizzle ORM**:
   - `nextCookies()` plugin **wajib berada paling akhir** di array `plugins` pada `betterAuth({ plugins: [admin(...), nextCookies()] })`.
   - Gunakan `schemaName: "auth"` pada `drizzleAdapter(db, { provider: "pg", schemaName: "auth" })` untuk memisahkan tabel autentikasi dari tabel bisnis di schema `public`.
   - **Penting:** Untuk Drizzle adapter, jangan gunakan `npx auth migrate` (hanya mendukung Kysely bawaan). Gunakan `npx auth@latest generate` untuk membuat schema Drizzle, lalu terapkan dengan `npx drizzle-kit generate && npx drizzle-kit migrate`.
4. **PostgreSQL 18+**:
   - Gunakan `uuidv7()` sebagai default primary key (time-ordered UUID, performa B-Tree index lebih baik dibanding UUIDv4 acak).
   - Gunakan `NUMERIC(18, 2)` untuk nominal **RAB** dan **Nilai** (hindari tipe `money` karena sensitif terhadap *locale* server).
   - Gunakan `DATE` untuk `masa_mulai` dan `masa_selesai` agar kalkulasi sisa hari dan notifikasi masa akurat tanpa selisih *timezone*.

---

## 4. Persona, Role & Matriks Hak Akses (RBAC)

Sistem memiliki **2 role** yang dikelola melalui plugin `admin()` Better Auth dan `createAccessControl`:

1. **`admin` (Administrator / Pimpinan / Monitoring)**
   - Memantau dashboard grafik, trafik, angka bobot progres, dan notifikasi masa.
   - Memiliki akses penuh melihat, menambah, mengedit, menghapus data pekerjaan, serta mengunduh laporan Excel/PDF.
   - Mengelola akun pengguna (membuat akun `operator`, reset password, menonaktifkan/ban akun) dan mengatur threshold notifikasi masa.
2. **`operator` (User Input / Staf Pencatatan)**
   - Menginput data pekerjaan baru sesuai 10 kolom yang ditentukan.
   - Melihat dan memperbarui progres pekerjaan (bobot, gambar, status, catatan progres).
   - Melihat status tenggat waktu pekerjaannya sendiri (tanpa akses manajemen user maupun pengaturan sistem).

### 4.1 Matriks Hak Akses
| Fitur / Aksi | `admin` | `operator` (User Input) |
| :--- | :---: | :---: |
| Login / Logout & Ganti Password sendiri | Ya | Ya |
| Dashboard Trafik, Grafik & Angka Bobot Progres | Ya (Semua Data) | Ringkasan Pribadi (opsional terbatas) |
| Lihat Daftar Pekerjaan | Ya (Semua Data) | Ya (Data yang diinput sendiri*) |
| Tambah Pekerjaan Baru | Ya | Ya |
| Edit Data & Update Progres (Bobot, Gambar, Status) | Ya (Semua Data) | Ya (Data sendiri*) |
| Hapus Pekerjaan (Soft Delete) | Ya | Tidak |
| Lihat & Kelola Notifikasi Masa | Ya (Semua Pekerjaan) | Ya (Pekerjaan sendiri) |
| Download Laporan Excel (`.xlsx`) | Ya | Tidak* |
| Download Laporan PDF (`.pdf`) | Ya | Tidak* |
| Manajemen Akun User (Tambah/Edit/Nonaktifkan) | Ya | Tidak |
| Pengaturan Sistem (Threshold H-7/H-3, Kop PDF) | Ya | Tidak |

*\*Dapat diubah menjadi akses lihat/edit bersama atau izin export untuk operator setelah konfirmasi klien (lihat Bagian 12).*

---

## 5. Kebutuhan Fungsional (Functional Requirements)

### FR-01: Autentikasi & Manajemen Pengguna (Better Auth)
- **Login Email & Password**: Halaman `/login` tanpa pendaftaran publik (*self-signup dinonaktifkan*), karena akun dibuat oleh Admin demi keamanan data internal.
- **Session Management**: Session disimpan di PostgreSQL (`auth.session`), cookie `HttpOnly`, `SameSite=Lax`, `Secure` (production).
- **Manajemen User (Admin)**:
  - Lihat daftar pengguna beserta role & status aktif.
  - Tambah akun baru (`operator` atau `admin`) via `auth.api.createUser`.
  - Reset password / nonaktifkan (`ban`) pengguna.
- **Proteksi Route**:
  - Pengguna belum login diarahkan ke `/login`.
  - Pengguna `operator` yang mengakses `/admin/*` ditolak (`403` / redirect ke `/pekerjaan`).

### FR-02: Pencatatan & Pengelolaan Data Pekerjaan (10 Kolom Inti)
Pemetaan langsung dari kebutuhan klien di [data.md](./data.md):

| No | Kolom di `data.md` | Field Database | Tipe Input / Format | Wajib | Validasi & Catatan |
| :-: | :--- | :--- | :--- | :-: | :--- |
| 1 | `nomer` | `nomer` | Text (unik) atau Auto-generate | Ya | Maks. 64 karakter (mis. `PKJ-2026-001` atau nomor kontrak/SPK). |
| 2 | `nama pekerjaan` | `nama_pekerjaan` | Text | Ya | Min. 3, maks. 255 karakter. |
| 3 | `instansi` | `instansi_id` / `instansi` | Select / Combobox (searchable) | Ya | Mengacu master `instansi` agar filter & grafik konsisten (bisa tambah baru). |
| 4 | `gambar` | `pekerjaan_gambar` (relasi) | File Upload (multiple gambar) | Opsional | JPG/JPEG/PNG/WEBP, maks. 5 MB/file, maks. 10 foto per pekerjaan + preview lightbox. |
| 5 | `rab` | `rab_nominal` (+ opsional `rab_file_url`) | Currency (`Rp`) + Opsional Upload PDF/XLSX | Ya | `>= 0`, `NUMERIC(18,2)`. Mendukung pencatatan nominal RAB sekaligus lampiran dokumen jika dibutuhkan. |
| 6 | `prusahaan` | `perusahaan_id` / `perusahaan` | Select / Combobox (searchable) | Ya | Mengacu master `perusahaan` pelaksana/vendor (bisa tambah baru). |
| 7 | `nilai` | `nilai_kontrak` | Currency (`Rp`) | Ya | `>= 0`, `NUMERIC(18,2)`. Peringatan UI (non-blocking) jika `nilai_kontrak > rab_nominal`. |
| 8 | `masa` | `masa_mulai`, `masa_selesai` | Date Range Picker | Ya | `masa_selesai >= masa_mulai`. Sistem otomatis menghitung durasi hari & sisa hari. |
| 9 | `bobot` | `bobot_progres` | Number / Slider (`0` – `100` %) | Ya | `0 <= bobot <= 100`, 2 desimal (`NUMERIC(5,2)`). |
| 10 | `status` | `status` | Enum Select | Ya | `DRAFT`, `BERJALAN`, `TERKENDALA`, `SELESAI`, `DIBATALKAN`. Jika `bobot = 100%`, UI menyarankan/otomatis set `SELESAI`. |

**Fitur Tambahan pada FR-02:**
- **Soft Delete**: Kolom `deleted_at` agar data yang dihapus Admin masih bisa diaudit/dipulihkan.
- **Catatan Progres**: Setiap perubahan `bobot_progres` atau `status` otomatis menyimpan log di `pekerjaan_riwayat` (siapa yang mengubah, nilai lama → baru, waktu, dan catatan opsional).
- **Deteksi Selisih Nilai & RAB**: Menampilkan deviasi/persentase `nilai_kontrak / rab_nominal` di halaman detail.

### FR-03: Dashboard Halaman Admin (Trafik, Bobot Progres — Grafik & Angka)
Halaman `/dashboard` dirancang agar Admin langsung memahami kondisi seluruh pekerjaan dalam satu layar:

1. **KPI Summary Cards (Angka Ringkasan)**:
   - **Total Pekerjaan** (beserta rincian jumlah `Berjalan` & `Selesai`).
   - **Rata-rata Bobot Progres** (`%` dilengkapi progress bar visual).
   - **Total RAB vs Total Nilai** (format Rupiah ringkas + tooltip nilai eksak).
   - **Perhatian Masa** (jumlah pekerjaan *Mendekati Tenggat* + *Terlambat*, dapat diklik untuk langsung memfilter daftar).
2. **Visualisasi Grafik (shadcn/ui `chart` / Recharts)**:
   - **Grafik Trafik Pekerjaan (Area/Line Chart)**: Jumlah pekerjaan yang diinput dan tren rata-rata bobot progres per bulan (filter tahun).
   - **Grafik Bobot Progres per Pekerjaan / Instansi (Horizontal Bar Chart)**: Menampilkan perbandingan persentase progres (`0–100%`) dengan label angka jelas (menampilkan Top 10 atau terfilter per instansi).
   - **Grafik Distribusi Status (Donut Chart)**: Proporsi jumlah & angka pekerjaan berdasarkan `DRAFT`, `BERJALAN`, `TERKENDALA`, `SELESAI`, `DIBATALKAN`.
3. **Panel Ringkas Peringatan Masa**: Daftar 5 pekerjaan paling mendesak (sisa hari terkecil / sudah lewat tenggat) lengkap dengan badge warna & tautan cepat ke detail.
4. **Filter Global Dashboard**: Filter berdasarkan **Tahun**, **Instansi**, dan **Status** yang memperbarui angka KPI dan seluruh grafik secara sinkron.

### FR-04: Sistem Notifikasi Masa (Otomatis & Terukur)
- **Aturan Kategori Urgensi** (untuk pekerjaan dengan `status NOT IN ('SELESAI', 'DIBATALKAN')` dan `bobot_progres < 100`):
  - **Aman**: Sisa hari > threshold peringatan pertama (default `> 7` hari) — badge hijau/netral.
  - **Mendekati Tenggat (H-7)**: `4 <= sisa_hari <= 7` — badge kuning/amber.
  - **Kritis (H-3 s.d. H-0)**: `0 <= sisa_hari <= 3` — badge oranye.
  - **Terlambat (Overdue)**: `sisa_hari < 0` — badge merah.
- **Mekanisme Pemicu**:
  - **Perhitungan Real-time saat query** (sehingga angka & warna badge di dashboard/tabel selalu akurat setiap hari tanpa risiko stale).
  - **Endpoint Scheduler / Cron (`POST /api/cron/check-deadlines`)** (dilindungi `CRON_SECRET`) yang dijalankan harian (mis. pukul 07.00 WIB) untuk menulis entri deduplikasi ke tabel `notifikasi_masa` per pekerjaan & level (`H7`, `H3`, `H0`, `OVERDUE`).
- **Tampilan di UI**:
  - Ikon lonceng di header dengan counter jumlah notifikasi belum dibaca.
  - Popover ringkas + halaman khusus `/notifikasi` dengan filter (*Belum Dibaca*, *Semua*, *Terlambat*, *Mendekati Tenggat*).
  - Aksi **Tandai Dibaca** & **Tandai Semua Dibaca**.
  - Baris pekerjaan yang `OVERDUE` atau `H-3` di-highlight halus pada tabel utama.

### FR-05: Tabel Data, Pencarian, Filter & Sorting
- Pencarian cepat (*debounced*) berdasarkan `nomer`, `nama_pekerjaan`, `instansi`, atau `perusahaan`.
- Filter multi-kriteria: **Instansi**, **Perusahaan**, **Status**, **Urgensi Masa** (Aman / H-7 / H-3 / Terlambat), dan **Rentang Masa Pelaksanaan**.
- Sorting server-side berdasarkan: Nomer, Nilai, Masa Selesai, Bobot Progres, dan Tanggal Update.
- Pagination server-side (default 10 / 25 / 50 baris per halaman).
- Indikator visual kolom `bobot_progres` (progress bar + angka `%`) dan badge `status` serta sisa hari.

### FR-06: Export Laporan (Excel & PDF)
Export selalu mengikuti **filter yang sedang aktif** di halaman daftar pekerjaan / dashboard:

1. **Export Excel (`/api/export/excel` — `.xlsx` via `exceljs`)**:
   - Baris judul laporan, tanggal cetak, serta filter aktif.
   - 10 kolom lengkap (Kolom `gambar` berupa jumlah foto/tautan; `masa` dipisah `Masa Mulai`, `Masa Selesai`, `Durasi (Hari)`, `Sisa Hari`).
   - Format angka Rupiah (`"Rp" #,##0`) untuk **RAB** dan **Nilai**, persentase (`0.00"%"`) untuk **Bobot**.
   - Header bold dengan warna aksen, auto-filter aktif, lebar kolom otomatis, dan **baris ringkasan total** (Total RAB, Total Nilai, Rata-rata Bobot).
   - Opsional Sheet 2: *Ringkasan per Instansi / Status*.
2. **Export PDF (`/api/export/pdf` — `.pdf` via `@react-pdf/renderer`)**:
   - Orientasi **Landscape A4** agar 10 kolom muat dengan rapi dan mudah dibaca.
   - Kop laporan (judul, nama instansi/organisasi dari pengaturan, tanggal cetak, nama pencetak).
   - Ringkasan KPI singkat (Total Pekerjaan, Total RAB, Total Nilai, Rata-rata Bobot).
   - Tabel rekap pekerjaan dengan header berulang di tiap halaman dan penomoran halaman (`Halaman X dari Y`).
   - Blok tanda tangan opsional di bagian akhir (Mengetahui / Admin).

---

## 6. Alur Kerja Sistem (Workflow)

Ringkasan alur sesuai kesepakatan di [workflow.md](./workflow.md):

```mermaid
flowchart TD
    Start(["Mulai / Buka Web App"]) --> Login["Login ke Sistem (Better Auth)"]
    Login --> CekRole{"Cek Role Pengguna"}

    CekRole -->|"operator (User Input)"| MenuInput["Halaman Pencatatan Data"]
    MenuInput --> InputData["Input 10 Data Pekerjaan\n(Nomer, Nama, Instansi, Gambar, RAB,\nPerusahaan, Nilai, Masa, Bobot, Status)"]
    InputData --> Simpan["Validasi Zod & Simpan ke PostgreSQL"]
    Simpan --> UpdateData["Update Progres Berkala\n(Bobot, Gambar, Status) + Log Riwayat"]

    Simpan --> CekMasa{"Cek Batas Masa\n(Real-time & Cron Harian)"}
    CekMasa -->|"H-7 / H-3 / H-0 / Overdue"| Notif["Buat Notifikasi Masa"]
    CekMasa -->|"Masih Aman"| Dashboard

    CekRole -->|"admin"| Dashboard["Dashboard Halaman Admin"]
    Notif --> Dashboard
    Dashboard --> Pantau["Pantau Trafik & Bobot Progres\n(Grafik dan Angka)"]
    Pantau --> CekNotif["Tinjau Notifikasi Masa"]
    CekNotif --> Export{"Butuh Laporan?"}
    Export -->|"Excel (.xlsx)"| DlExcel["Generate & Download Excel"]
    Export -->|"PDF (.pdf)"| DlPdf["Generate & Download PDF"]
    Export -->|"Tidak"| Selesai(["Selesai"])
    DlExcel --> Selesai
    DlPdf --> Selesai
    UpdateData --> Selesai
```

---

## 7. Desain Skema Database (PostgreSQL 18+ & Drizzle ORM)

### 7.1 Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    AUTH_USER ||--o{ PEKERJAAN : "created_by / updated_by"
    AUTH_USER ||--o{ PEKERJAAN_RIWAYAT : "changed_by"
    AUTH_USER ||--o{ NOTIFIKASI_MASA : "read_by"

    INSTANSI ||--o{ PEKERJAAN : "memiliki"
    PERUSAHAAN ||--o{ PEKERJAAN : "mengerjakan"

    PEKERJAAN ||--o{ PEKERJAAN_GAMBAR : "memiliki"
    PEKERJAAN ||--o{ PEKERJAAN_RIWAYAT : "mencatat"
    PEKERJAAN ||--o{ NOTIFIKASI_MASA : "memicu"

    AUTH_USER {
        text id PK
        text name
        text email UK
        text role "admin | operator"
        boolean banned
        timestamp created_at
    }
    INSTANSI {
        uuid id PK "uuidv7()"
        text nama UK
        text kode
        timestamp created_at
    }
    PERUSAHAAN {
        uuid id PK "uuidv7()"
        text nama UK
        text kontak
        text alamat
        timestamp created_at
    }
    PEKERJAAN {
        uuid id PK "uuidv7()"
        text nomer UK
        text nama_pekerjaan
        uuid instansi_id FK
        uuid perusahaan_id FK
        numeric rab_nominal "NUMERIC(18,2)"
        text rab_file_url "nullable"
        numeric nilai_kontrak "NUMERIC(18,2)"
        date masa_mulai
        date masa_selesai
        numeric bobot_progres "NUMERIC(5,2) 0-100"
        enum status "DRAFT|BERJALAN|TERKENDALA|SELESAI|DIBATALKAN"
        text keterangan "nullable"
        text created_by FK
        text updated_by FK
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at "nullable"
    }
    PEKERJAAN_GAMBAR {
        uuid id PK "uuidv7()"
        uuid pekerjaan_id FK
        text file_url
        text file_name
        text mime_type
        integer file_size
        text caption "nullable"
        integer urutan
        text uploaded_by FK
        timestamp created_at
    }
    PEKERJAAN_RIWAYAT {
        uuid id PK "uuidv7()"
        uuid pekerjaan_id FK
        numeric bobot_lama
        numeric bobot_baru
        enum status_lama
        enum status_baru
        text catatan "nullable"
        text changed_by FK
        timestamp created_at
    }
    NOTIFIKASI_MASA {
        uuid id PK "uuidv7()"
        uuid pekerjaan_id FK
        enum level "H7|H3|H0|OVERDUE"
        date target_date "masa_selesai saat notifikasi dibuat"
        text pesan
        boolean is_read
        timestamp read_at "nullable"
        text read_by FK "nullable"
        timestamp created_at
    }
    PENGATURAN {
        text key PK
        jsonb value
        timestamp updated_at
    }
```

### 7.2 Catatan Index & Constraint Penting
- `UNIQUE (nomer)` pada `pekerjaan` (partial index `WHERE deleted_at IS NULL` agar nomor bekas data yang dihapus dapat dipakai ulang jika perlu).
- `CHECK (bobot_progres >= 0 AND bobot_progres <= 100)`.
- `CHECK (rab_nominal >= 0 AND nilai_kontrak >= 0)`.
- `CHECK (masa_selesai >= masa_mulai)`.
- Composite index `idx_pekerjaan_status_masa ON pekerjaan (status, masa_selesai) WHERE deleted_at IS NULL` untuk mempercepat query notifikasi masa & filter dashboard.
- Index `idx_pekerjaan_instansi ON pekerjaan (instansi_id)` dan `idx_pekerjaan_perusahaan ON pekerjaan (perusahaan_id)`.
- Unique constraint `UNIQUE (pekerjaan_id, level, target_date)` pada `notifikasi_masa` agar cron harian tidak membuat notifikasi ganda untuk tenggat yang sama (jika `masa_selesai` diperpanjang, notifikasi baru tetap bisa dibuat).
- Tabel `auth.user`, `auth.session`, `auth.account`, `auth.verification` dibuat otomatis oleh CLI Better Auth (`npx auth@latest generate`).

---

## 8. Struktur Proyek & Arsitektur Route (Next.js App Router)

```text
src/
├── proxy.ts                              # Next.js 16+ Proxy (cek session & proteksi route)
├── app/
│   ├── layout.tsx                        # Root layout, font, ThemeProvider, Toaster (Sonner)
│   ├── globals.css                       # Tailwind CSS v4 + shadcn/ui v4 theme tokens
│   ├── (auth)/
│   │   └── login/page.tsx                # Halaman Login
│   ├── (app)/                            # Protected layout (Sidebar + Topbar + Bell Notifikasi)
│   │   ├── layout.tsx                    # Validasi sesi server-side & render sidebar sesuai role
│   │   ├── dashboard/page.tsx            # Dashboard Admin (KPI, Grafik Trafik, Bobot, Peringatan Masa)
│   │   ├── pekerjaan/
│   │   │   ├── page.tsx                  # Tabel Data Pekerjaan (Filter, Search, Export Excel/PDF)
│   │   │   ├── baru/page.tsx             # Form Input Pekerjaan Baru (10 kolom)
│   │   │   └── [id]/
│   │   │       ├── page.tsx              # Detail Pekerjaan, Galeri Gambar, Riwayat Progres
│   │   │       └── edit/page.tsx         # Form Edit & Update Progres
│   │   ├── notifikasi/page.tsx           # Daftar Lengkap Notifikasi Masa
│   │   └── admin/
│   │       ├── users/page.tsx            # Manajemen Akun User (Admin only)
│   │       └── pengaturan/page.tsx       # Threshold H-7/H-3 & Kop Laporan PDF (Admin only)
│   └── api/
│       ├── auth/[...all]/route.ts        # Better Auth handler (toNextJsHandler)
│       ├── upload/route.ts               # Upload tervalidasi (gambar & opsional file RAB)
│       ├── files/[...path]/route.ts      # Serving file terproteksi (cek session)
│       ├── export/
│       │   ├── excel/route.ts            # Stream file .xlsx (exceljs)
│       │   └── pdf/route.ts              # Stream file .pdf (@react-pdf/renderer)
│       └── cron/
│           └── check-deadlines/route.ts  # Endpoint harian generate notifikasi_masa (CRON_SECRET)
├── components/
│   ├── ui/                               # Komponen hasil `npx shadcn@latest add ...`
│   ├── charts/                           # Komponen Trafik, Bobot Bar Chart, Status Donut Chart
│   ├── pekerjaan/                        # Form, DataTable, Uploader, Lightbox, Timeline Riwayat
│   ├── notifikasi/                       # Bell popover & list item
│   └── layout/                           # AppSidebar, Topbar, Breadcrumb
├── db/
│   ├── index.ts                          # Pool pg + drizzle instance
│   ├── auth-schema.ts                    # Generated oleh `npx auth@latest generate`
│   ├── schema.ts                         # Schema bisnis (instansi, perusahaan, pekerjaan, dll.)
│   └── seed.ts                           # Seed akun admin awal & data master contoh
├── lib/
│   ├── auth.ts                           # Konfigurasi Better Auth server
│   ├── auth-client.ts                    # Konfigurasi Better Auth client
│   ├── permissions.ts                    # createAccessControl roles (admin & operator)
│   ├── deadline.ts                       # Helper kalkulasi sisa hari & status urgensi masa
│   ├── validators/pekerjaan.ts           # Skema Zod
│   └── format.ts                         # Formatter Rupiah (IDR), persentase, tanggal Indonesia
└── actions/
    ├── pekerjaan.actions.ts              # Server Actions CRUD & update progres
    ├── master.actions.ts                 # Server Actions Instansi & Perusahaan
    ├── notifikasi.actions.ts             # Server Actions tandai baca
    └── pengaturan.actions.ts             # Server Actions setting threshold & kop PDF
```

---

## 9. Referensi Konfigurasi Inti (Mengacu Context7 MCP)

### 9.1 Inisialisasi Proyek
```bash
npx create-next-app@latest app-pencatatan --yes --app
npx shadcn@latest init
npx shadcn@latest add button card chart table input label select badge dialog sheet sidebar sonner dropdown-menu popover progress calendar separator avatar skeleton tooltip tabs textarea
```

### 9.2 Tailwind CSS v4 (`postcss.config.mjs` & `src/app/globals.css`)
```js
// postcss.config.mjs
export default {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};
```

```css
/* src/app/globals.css */
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-border: var(--border);
  --color-destructive: var(--destructive);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
}
/* Token warna :root dan .dark dalam format oklch() dihasilkan oleh shadcn init */
```

### 9.3 Better Auth RBAC (`src/lib/permissions.ts`)
```ts
import { createAccessControl } from "better-auth/plugins/access";

export const statement = {
  pekerjaan: ["create", "read", "read_all", "update", "update_all", "delete"],
  laporan: ["export_excel", "export_pdf"],
  notifikasi: ["read", "manage"],
  pengaturan: ["manage"],
} as const;

export const ac = createAccessControl(statement);

export const operatorRole = ac.newRole({
  pekerjaan: ["create", "read", "update"],
  notifikasi: ["read"],
});

export const adminRole = ac.newRole({
  pekerjaan: ["create", "read", "read_all", "update", "update_all", "delete"],
  laporan: ["export_excel", "export_pdf"],
  notifikasi: ["read", "manage"],
  pengaturan: ["manage"],
});
```

### 9.4 Better Auth Server (`src/lib/auth.ts`) & Handler
```ts
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as authSchema from "@/db/auth-schema";
import { ac, adminRole, operatorRole } from "@/lib/permissions";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schemaName: "auth",
    schema: authSchema,
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true, // Akun dibuat oleh Admin
  },
  plugins: [
    admin({
      ac,
      roles: {
        admin: adminRole,
        operator: operatorRole,
      },
      defaultRole: "operator",
      adminRoles: ["admin"],
    }),
    nextCookies(), // Wajib sebagai plugin terakhir
  ],
});
```

```ts
// src/app/api/auth/[...all]/route.ts
import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);
```

### 9.5 Next.js 16+ Proxy (`src/proxy.ts`)
```ts
import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/pekerjaan/:path*", "/notifikasi/:path*", "/admin/:path*"],
};
```

> **Alur Migrasi Database (Wajib Urutan Ini):**
> 1. `npx auth@latest generate` → menghasilkan `src/db/auth-schema.ts`
> 2. `npx drizzle-kit generate` → menghasilkan file migrasi SQL
> 3. `npx drizzle-kit migrate` → menerapkan tabel `auth.*` & `public.*` ke PostgreSQL

---

## 10. Kebutuhan Non-Fungsional (NFR)

- **Keamanan**:
  - Setiap Server Action dan API Route wajib memverifikasi `session` dan izin dengan `auth.api.userHasPermission(...)` (defense-in-depth, tidak hanya mengandalkan `proxy.ts`).
  - Validasi upload file di server: cek ekstensi **dan** *magic bytes*/MIME type asli, batas ukuran, rename file menggunakan `uuidv7()`, serta cegah *path traversal*.
  - Endpoint `/api/cron/check-deadlines` wajib memeriksa header `Authorization: Bearer ${CRON_SECRET}`.
  - Semua query melalui Drizzle ORM (parameterized) untuk mencegah SQL Injection.
- **Performa**:
  - Target waktu muat Dashboard Admin < 2 detik untuk hingga 5.000 baris pekerjaan.
  - Optimasi gambar (`next/image` atau pembuatan thumbnail kompresi) agar halaman detail & tabel tetap ringan.
  - Query agregasi dashboard dieksekusi di PostgreSQL (`SUM`, `AVG`, `COUNT`, `DATE_TRUNC`).
- **Ketersediaan & Backup**:
  - Backup harian otomatis database PostgreSQL (`pg_dump`) dan direktori/bucket file upload.
  - Variabel sensitif disimpan di `.env` (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CRON_SECRET`).
- **Responsivitas & Aksesibilitas**:
  - Optimal di Desktop (`>= 1280px`) untuk monitoring & tabel lebar, serta tetap nyaman di Tablet/Mobile (`>= 375px`) untuk operator lapangan yang mengunggah foto progres.
  - Mengikuti standar kontras & navigasi keyboard bawaan komponen shadcn/ui + mendukung mode Terang/Gelap (*Light/Dark Mode*).

---

## 11. Environment Variables (`.env.example`)

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/app_pencatatan"
BETTER_AUTH_SECRET="ganti-dengan-random-32-karakter-atau-lebih"
BETTER_AUTH_URL="http://localhost:3000"
CRON_SECRET="ganti-dengan-secret-cron-harian"
STORAGE_DRIVER="local" # atau "s3"
UPLOAD_DIR="./storage/uploads"
```

---

## 12. Asumsi & Pertanyaan Terbuka (Untuk Konfirmasi Klien)

Sebelum tahap development dimulai, mohon konfirmasi beberapa poin berikut bersama klien:

1. **Kolom `nomer`**: Apakah diisi manual (mis. nomor kontrak/SPK) atau dibuat otomatis oleh sistem (mis. `PKJ-2026-0001`)?
2. **Kolom `rab`**: Saat ini dirancang menerima **nominal angka (Rp)** + opsional **lampiran file RAB (PDF/XLSX)**. Apakah klien membutuhkan upload file RAB wajib, atau cukup angka?
3. **Kolom `gambar`**: Sudah dirancang mendukung *multiple* foto progres (maks. 10 foto/pekerjaan). Apakah perlu pengelompokan foto per tanggal progres?
4. **Hak Akses `operator`**: Apakah operator hanya boleh melihat/mengedit pekerjaan yang ia input sendiri, atau semua operator boleh saling mengedit? Dan apakah operator boleh mengunduh Excel/PDF?
5. **Notifikasi Masa**: Tahap MVP menggunakan **notifikasi dalam web** (badge lonceng, halaman `/notifikasi`, dan highlight merah). Apakah ke depannya perlu integrasi **Email atau WhatsApp Gateway**?
6. **Format Kop Surat PDF**: Apakah ada logo, alamat instansi, dan blok tanda tangan resmi yang wajib dicantumkan di laporan PDF?

---

## 13. Roadmap Implementasi

| Fase | Ruang Lingkup | Estimasi | Deliverable |
| :--- | :--- | :---: | :--- |
| **Fase 1: Fondasi & Auth** | Setup Next.js 16+, Tailwind v4, shadcn/ui v4, PostgreSQL + Drizzle ORM, Better Auth (`admin` plugin + `operator` role), `proxy.ts`, login & manajemen user. | 3–4 hari | Sistem autentikasi & RBAC berjalan + seed Admin. |
| **Fase 2: Master & CRUD Pekerjaan** | Tabel `instansi`, `perusahaan`, `pekerjaan`, `pekerjaan_gambar`, `pekerjaan_riwayat`; form 10 kolom, upload gambar aman, DataTable filter/search/sort. | 5–6 hari | Operator & Admin dapat mengelola data pekerjaan penuh. |
| **Fase 3: Dashboard & Notifikasi Masa** | KPI cards, 3 grafik interaktif (Trafik, Bobot Progres, Status), helper urgensi masa, bell icon, halaman `/notifikasi`, cron harian. | 4–5 hari | Dashboard monitoring & peringatan tenggat berfungsi. |
| **Fase 4: Export Excel & PDF** | Route handler `/api/export/excel` (`exceljs`) & `/api/export/pdf` (`@react-pdf/renderer`) sesuai filter aktif. | 2–3 hari | Unduhan laporan `.xlsx` & `.pdf` siap pakai. |
| **Fase 5: Pengujian, UAT & Deploy** | Uji RBAC, uji validasi upload, uji performa tabel, UAT bersama klien, setup production PostgreSQL + cron + backup. | 3–4 hari | Aplikasi live & siap digunakan klien. |

---

## 14. Kriteria Penerimaan (Acceptance Criteria)

- [ ] Pengguna tidak dapat mengakses `/dashboard`, `/pekerjaan`, `/notifikasi`, `/admin/*`, maupun `/api/export/*` tanpa sesi Better Auth yang valid.
- [ ] Akun `operator` dapat menambah pekerjaan lengkap dengan 10 kolom data dan mengunggah gambar (JPG/PNG/WEBP), namun tidak dapat menghapus pekerjaan maupun membuka `/admin/users`.
- [ ] Setiap perubahan `bobot_progres` dan `status` tercatat otomatis di riwayat progres beserta nama user dan waktunya.
- [ ] Halaman `/dashboard` Admin menampilkan angka KPI, grafik trafik bulanan, grafik bobot progres, grafik status, dan daftar pekerjaan mendekati/lewat masa pelaksanaan sesuai filter aktif.
- [ ] Pekerjaan dengan sisa waktu `<= 7` hari (belum selesai, bobot < 100%) otomatis memunculkan Notifikasi Masa; pekerjaan lewat tenggat ditandai merah (`OVERDUE`).
- [ ] Tombol Download **Excel** menghasilkan file `.xlsx` valid dengan format Rupiah, persentase, dan baris total sesuai filter aktif.
- [ ] Tombol Download **PDF** menghasilkan file `.pdf` landscape rapi berisi kop, ringkasan KPI, dan seluruh kolom pekerjaan sesuai filter aktif.
- [ ] Seluruh konfigurasi stack (`proxy.ts`, `@tailwindcss/postcss`, `@import "tailwindcss"`, `nextCookies()`, `drizzleAdapter`, `uuidv7()`) berjalan tanpa error build (`npm run build`).
