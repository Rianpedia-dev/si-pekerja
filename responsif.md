# Rencana Implementasi Responsif (Mobile, iPad/Tablet, Desktop)
# SIPEKERJA — Sistem Pencatatan & Monitoring Pekerjaan

Dokumen ini menjadi panduan teknis dan UX untuk menyesuaikan seluruh halaman aplikasi agar **rapi, bersih, mudah dipahami, dan nyaman digunakan** di **Mobile**, **iPad/Tablet**, maupun **Desktop** tanpa menambah tombol pintasan atau elemen UI ganda.

---

## 1. Prinsip Utama Desain Responsif (Anti-Clutter)

1. **Satu Fungsi, Satu Tempat (Tanpa Pintasan Ganda)**
   - **Tidak** menambahkan Bottom Navigation Bar di mobile (karena sudah ada **Sidebar Drawer** lewat tombol menu di Topbar).
   - **Tidak** menambahkan Floating Action Button (`+`) di sudut layar (karena tombol *Tambah* sudah ada di toolbar `/pekerjaan` dan menu *Input Pekerjaan* di Sidebar).
   - **Tidak** menggandakan tombol *Export*, *Ganti Role*, atau *Keluar* di beberapa area halaman.
2. **Hierarki Informasi Bertahap**
   - Di layar kecil, tampilkan data **paling penting** dulu (nama, status, bobot, tenggat); detail sekunder dibuka di halaman Detail atau lewat menu `⋯`.
3. **Ukuran Sentuh Nyaman (Touch Target)**
   - Pada **Mobile & iPad**, elemen interaktif (button, input, select, item menu) memiliki tinggi minimal `40px–44px` (`h-10` atau `min-h-10`) agar mudah ditekan jari.
   - Pada **Desktop**, tetap ringkas dan padat (`h-8`–`h-9`) agar banyak data terlihat tanpa terasa penuh.
4. **Bebas Horizontal Overflow Tak Terkontrol**
   - Tidak ada halaman yang mengalami *scroll* ke samping pada level `body` di lebar `360px` maupun `768px`.

---

## 2. Standar Breakpoint & Grid

Mengacu pada breakpoint default **Tailwind CSS v4**:

| Device | Breakpoint | Lebar Layar | Layout Sidebar | Padding Halaman | Kolom Grid Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Mobile Kecil** | `< sm` | `360px – 479px` | Drawer overlay (tertutup default) | `p-3` (`12px`) | `1 kolom` (KPI `2 kolom` kompak) |
| **Mobile Besar** | `sm` | `480px – 767px` | Drawer overlay (tertutup default) | `p-4` (`16px`) | `1 kolom` (KPI `2 kolom`) |
| **iPad Portrait** | `md` | `768px – 1023px` | Collapsible / Drawer otomatis | `p-5` (`20px`) | `2 kolom` (Grafik 1 kolom penuh) |
| **iPad Landscape / Laptop** | `lg` | `1024px – 1279px` | Sidebar tetap (`collapsible="icon"`) | `p-6` (`24px`) | `3 kolom` (Grafik `2+1`, KPI `4 kolom`) |
| **Desktop Lebar** | `xl` / `2xl` | `≥ 1280px` | Sidebar tetap terbuka | `p-6 max-w-[1440px]` | Penuh (10 kolom tabel terlihat rapi) |

---

## 3. Penyesuaian Skala Komponen UI Global

| Komponen | Mobile (`< md`) | iPad (`md – lg`) | Desktop (`≥ lg`) |
| :--- | :--- | :--- | :--- |
| **Input & Select** | `h-10 text-sm w-full` (mencegah auto-zoom iOS pakai minimal `text-base` atau `16px` pada input fokus bila perlu) | `h-9 text-sm` | `h-8 text-xs` / `h-9 text-sm` |
| **Button Utama** | `h-9` atau `h-10`, label ringkas 1–2 kata | `h-8`–`h-9` | `h-8`–`h-9` |
| **Card Padding** | `p-3.5` dengan `gap-3` | `p-4` dengan `gap-4` | `p-4`–`p-5` dengan `gap-4`–`gap-5` |
| **Tipografi Judul Page** | `text-sm font-semibold` (1 baris truncate) | `text-sm`–`text-base` | `text-sm`–`text-base` |
| **Angka KPI** | `text-xl font-bold tabular-nums` | `text-2xl font-bold` | `text-2xl font-bold` |
| **Dialog / Modal** | `w-[calc(100vw-1.5rem)] max-h-[88vh] overflow-y-auto` | `max-w-lg` / `max-w-2xl` | Sesuai konten |
| **Popover Notifikasi** | `w-[calc(100vw-1.5rem)] max-w-sm` | `w-80` | `w-80` |
| **Tabs Filter** | `overflow-x-auto flex-nowrap w-full` (bisa geser jari) | Inline wrap halus | Inline |
| **Tabel Data** | **Ubah menjadi Card List (`md:hidden`)** | Tabel ringkas (`hidden md:block`, sembunyikan kolom sekunder / scroll halus) | Tabel lengkap semua kolom |

---

## 4. Plan Detail Per Halaman

### 4.1 Shell Global: Sidebar & Topbar
**File:** `src/components/layout/app-sidebar.tsx`, `src/components/layout/topbar.tsx`, `src/app/(app)/layout.tsx`
- **Mobile (`< 768px`)**:
  - Sidebar tampil sebagai **Sheet Drawer** dari kiri ketika ikon menu ditekan; otomatis **menutup** setiap kali pengguna berpindah halaman (`pathname` berubah).
  - Topbar `h-14` agar nyaman dijangkau ibu jari; tampilkan *Menu Trigger*, *Judul 1–2 kata*, *Bell Notifikasi*, *Theme Toggle*, dan *Avatar Menu* dengan jarak proporsional (`gap-1`).
  - Popover notifikasi memakai `w-[calc(100vw-1.5rem)] max-w-sm` supaya tidak terpotong tepi kanan layar `360px`.
- **iPad (`768px – 1023px`)**:
  - Karena `useIsMobile()` memakai batas `< 768px`, iPad Portrait (`768px`) masuk mode sidebar desktop. Agar area konten utama tetap lega (`~720px`), `SidebarProvider` / wrapper layout otomatis mengatur sidebar ke mode **collapsed icon (`48px`)** saat lebar `768px – 1023px`, dan terbuka penuh (`256px`) di `≥ 1024px`.
- **Desktop (`≥ 1024px`)**:
  - Sidebar tetap terlihat dengan opsi collapse ke ikon (`SidebarRail`).
  - Container konten `max-w-[1440px] mx-auto px-6 py-5` (mobile `px-3 py-3.5`, iPad `px-5 py-4`).

```text
[Mobile <768px]               [iPad 768-1023px]             [Desktop >=1024px]
+--------------------+        +---+------------------+      +-------+--------------------+
| [=] Judul   [B][U] |        | I | Judul     [B][U] |      | Logo  | Judul       [B][U] |
+--------------------+        | c +------------------+      | Menu  +--------------------+
|                    |        | o |                  |      |  ...  |                    |
|   Konten 1 Kolom   |        | n | Konten 1-2 Kolom |      |       | Konten Penuh       |
|  (Card List / KPI) |        |   | (Tabel Ringkas)  |      | User  | (Tabel 10 Kolom)   |
+--------------------+        +---+------------------+      +-------+--------------------+
```

---

### 4.2 Halaman Login (`/login`)
**File:** `src/app/(auth)/login/page.tsx`
- **Mobile**: Padding layar `p-4`, kartu penuh (`w-full max-w-sm`), input tinggi `h-10` dan `text-base sm:text-sm` (menghindari auto-zoom Safari iOS), tombol *Masuk* `h-10 w-full`, tombol demo *Admin* / *Operator* berdampingan `grid-cols-2`.
- **iPad & Desktop**: Tetap terpusat rapi dengan latar `bg-muted/60` yang bersih (tanpa panel pemasaran atau teks tambahan).

---

### 4.3 Halaman Dashboard (`/dashboard`)
**File:** `src/app/(app)/dashboard/page.tsx`, `src/components/charts/dashboard-charts.tsx`
- **Baris Filter Global**:
  - **Mobile**: Grid `grid-cols-2 gap-2` (*Tahun* & *Status* sejajar 1 baris, *Instansi* lebar penuh `col-span-2`), tombol *Export* (Admin) di baris kanan atas atau sejajar *Reset* tanpa memakan tinggi berlebih.
  - **iPad & Desktop**: Inline satu baris (`flex flex-wrap items-center justify-between`).
- **4 KPI Cards**:
  - **Mobile (`360px`)**: `grid-cols-2 gap-2.5`, padding `p-3.5`, angka `text-xl` (format Rupiah ringkas `Rp 14,5 M` sehingga tidak mematahkan baris).
  - **iPad**: `grid-cols-2 gap-3.5` atau `md:grid-cols-4` dengan teks ringkas.
  - **Desktop**: `lg:grid-cols-4 gap-4`.
- **Grafik (`TrafikChartCard`, `StatusDonutCard`, `BobotProgresBarCard`)**:
  - **Trafik & Tren Bobot**:
    - Mobile: `h-[210px]`, sembunyikan/perkecil font tick (`fontSize: 10`), `interval="preserveStartEnd"` agar label bulan tidak bertumpuk.
    - iPad & Desktop: `h-[260px]`.
  - **Status Pekerjaan (Donut)**:
    - Mobile: `h-[180px]`, `innerRadius={46} outerRadius={68}`, legend wrap rapi di bawah.
    - iPad & Desktop: `h-[190px]`.
  - **Bobot Progres (Horizontal Bar)**:
    - Gunakan hook `useIsMobile()` atau lebar dinamis untuk `YAxis`: di **Mobile** `width={108}` dan potong label maks. `16 karakter`; di **iPad/Desktop** `width={162}` dan potong maks. `26 karakter`.
    - Tinggi chart: Mobile `h-[230px]`, iPad/Desktop `h-[250px]`.
- **Daftar Tenggat Terdekat**:
  - Di **Mobile & iPad Portrait**, tampil penuh di bawah grafik (`grid-cols-1`) dengan item 1 baris rapi (nama + bobot + badge tenggat).
  - Di **Desktop**, berdampingan `2+1` dengan grafik Bobot Progres.

---

### 4.4 Halaman Data Pekerjaan (`/pekerjaan`) — *Paling Kritis di Mobile!*
**File:** `src/app/(app)/pekerjaan/page.tsx`
- **Toolbar Pencarian & Filter**:
  - **Mobile (`< md`)**: Tampilkan hanya **1 Search Input (`flex-1`)**, **1 tombol `Filter` (membuka `Sheet` panel berisi Instansi, Status, Masa, Reset — dengan badge titik kecil jika filter aktif)**, dan **1 tombol `Tambah`**. Tombol **Export** (Admin) diletakkan ringkas di dalam menu `Export` sejajar. *Mengurangi tumpukan 4 dropdown di layar sempit!*
  - **iPad (`md – lg`)**: Search + Filter dropdown wrap rapi 2 baris maksimal.
  - **Desktop (`≥ lg`)**: Seluruh filter, Export, dan Tambah dalam 1 baris.
- **Ringkasan Angka di Header Tabel**:
  - **Mobile**: `grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]` (4 metrik rapi 2x2).
  - **iPad & Desktop**: 1 baris inline (`flex flex-wrap gap-x-4`).
- **Penyajian Data**:
  - **Mobile (`md:hidden`) — Card List Bersih**:
    Setiap pekerjaan tampil sebagai kartu ringkas berisi:
    - Baris 1: `Nomer` (mono, primary link) + `StatusBadge` + menu `⋯` (*Detail, Edit, Hapus*).
    - Baris 2: `Nama Pekerjaan` (2 baris max, font-medium).
    - Baris 3: `Instansi` • `Perusahaan` (truncate 1 baris, muted).
    - Baris 4: Progress bar `Bobot` + angka `%`.
    - Baris 5: `Nilai` (compact) | `Masa Selesai` + `DeadlineBadge`.
    - *Thumbnail foto kecil (opsional jika ada) di sisi kiri judul agar tidak memakan tinggi.*
  - **iPad (`md` – `xl`) — Tabel Ringkas (`overflow-x-auto`)**:
    Tampilkan kolom utama (*Nomer, Pekerjaan, Nilai, Masa, Bobot, Status, Aksi*) dan sembunyikan kolom sekunder yang lebar (*Foto, RAB, Perusahaan*) menggunakan `hidden xl:table-cell` (tetap bisa dilihat di Detail/Desktop) — menghindari scroll horizontal yang melelahkan di iPad!
  - **Desktop (`≥ xl`) — Tabel Lengkap 10 Kolom**:
    Tampilkan seluruh kolom (*Nomer, Pekerjaan, Instansi, Foto, RAB, Perusahaan, Nilai, Masa, Bobot, Status, Aksi*).
- **Pagination**:
  - Sentuh mudah (`size="icon-sm"` di desktop, `size="icon"` di mobile).
- **Preview Laporan PDF (`PdfPreviewDialog`)**:
  - **Mobile**: Sediakan informasi singkat *"Pratinjau landscape dioptimalkan untuk layar lebar atau langsung klik Cetak / Simpan PDF"* dengan container scroll horizontal mulus (`overflow-x-auto touch-pan-x`) tanpa memotong tombol tutup/cetak.
  - **iPad & Desktop**: Pratinjau A4 Landscape penuh dengan tombol *Cetak / Simpan PDF*.

---

### 4.5 Halaman Input & Edit Pekerjaan (`/pekerjaan/baru`, `/pekerjaan/[id]/edit`)
**File:** `src/components/pekerjaan/pekerjaan-form.tsx`
- **Bar Aksi Atas (`Kembali`, `Batal`, `Simpan`)**:
  - **Mobile**: `sticky top-14 z-20` dengan background blur tipis (bukan tombol ganda di bawah!), sehingga tombol *Simpan* selalu mudah dijangkau saat scroll form panjang di HP.
  - **iPad & Desktop**: Bar normal di atas form.
- **Tata Letak Grid Form**:
  - **Mobile & iPad Portrait (`< lg`)**: `1 kolom` berurutan alami: *Identitas → Anggaran → Masa → Bobot & Status → Dokumentasi → Keterangan*.
  - **Desktop (`≥ lg`)**: `grid-cols-3` (`2/3` kiri + `1/3` kanan untuk Masa, Bobot & Status).
- **Input Ramah Mobile**:
  - Tambahkan `inputMode="numeric"` pada input **RAB**, **Nilai**, dan **Bobot** agar keyboard angka muncul otomatis di HP/iPad.
  - Input tanggal native (`type="date"`) dengan tinggi `h-10 md:h-9`.
  - Grid preview foto upload: `grid-cols-1 sm:grid-cols-2`, tombol hapus foto `size-7` (cukup besar untuk jari).
  - Dialog *Tambah Instansi / Perusahaan Cepat*: `w-[calc(100vw-1.5rem)] sm:max-w-md`.

---

### 4.6 Halaman Detail Pekerjaan (`/pekerjaan/[id]`)
**File:** `src/app/(app)/pekerjaan/[id]/page.tsx`
- **Bar Aksi Atas**:
  - **Mobile**: `Kembali` di kiri, aksi utama (`Update Bobot` + `Edit`) di baris rapi; jika Admin, tombol `Hapus` masuk ke menu `⋯` atau tetap ringkas berikon agar tidak wrap canggung menjadi 3 baris.
- **Header Ringkasan**:
  - **Mobile**: Judul + badge → kotak *Bobot Progres* lebar penuh (`w-full`) di bawahnya.
  - **iPad & Desktop**: Judul kiri, kotak *Bobot Progres* `w-64` di kanan.
- **Grid Rincian & Galeri**:
  - **Mobile**: `1 kolom` (Rincian → Galeri → Riwayat Progres).
  - **iPad**: Rincian `2 kolom`, Galeri `2 kolom`, Riwayat di bawah penuh.
  - **Desktop**: `2/3` (Rincian + Galeri) dan `1/3` kanan (Riwayat Progres).
- **Lightbox Foto**: `max-w-[calc(100vw-1rem)] sm:max-w-3xl`, gambar `max-h-[70vh] object-contain`.

---

### 4.7 Halaman Notifikasi Masa (`/notifikasi`)
**File:** `src/app/(app)/notifikasi/page.tsx`
- **Header Ringkas**: Stack vertikal rapi di mobile (`flex-col gap-2 sm:flex-row sm:items-center sm:justify-between`).
- **Tab Filter Kategori**:
  - **Mobile**: `overflow-x-auto flex-nowrap justify-start` (scrollbar tersembunyi rapi) agar tidak pecah menjadi 2–3 baris.
  - **iPad & Desktop**: Tampil sejajar 1 baris.
- **Kartu Notifikasi**:
  - **Mobile**: Konten atas, 2 tombol (*Tandai Dibaca* + *Lihat*) sejajar 2 kolom di bawah (`grid grid-cols-2 gap-2 sm:flex`).
  - **iPad & Desktop**: Konten kiri, tombol kanan sejajar vertikal tengah.

---

### 4.8 Halaman Admin: Pengguna (`/admin/users`)
**File:** `src/app/(app)/admin/users/page.tsx`
- **Header Kartu**: Judul + ringkasan hitungan di kiri, tombol *Tambah* di kanan (wrap rapi di mobile).
- **Mobile (`md:hidden`)**: Tampilkan daftar **Card Pengguna** ringkas (Avatar, Nama, Email, RoleBadge, Status Aktif/Nonaktif, Jumlah data, tombol ikon Edit / Reset / Nonaktifkan sejajar di kanan).
- **iPad & Desktop (`hidden md:block`)**: Tabel rapi; sembunyikan kolom *Dibuat Pada* pada `md` jika terasa sempit (`hidden lg:table-cell`).

---

### 4.9 Halaman Admin: Pengaturan & Master Data (`/admin/pengaturan`)
**File:** `src/app/(app)/admin/pengaturan/page.tsx`
- **Tabs (`Notifikasi & Kop PDF`, `Master Instansi`, `Master Perusahaan`)**:
  - `overflow-x-auto flex-nowrap` di mobile agar 1 baris rapi.
- **Tab Notifikasi & Kop PDF**:
  - `grid-cols-1 lg:grid-cols-2`.
  - Input pasangan (Threshold H-/Kritis, Kota/Jabatan, Nama/NIP): `grid-cols-1 sm:grid-cols-2`.
  - Mini preview Kop Laporan: teks mengecil proporsional (`text-[9px] sm:text-[10px]`) dan wrap aman.
- **Tab Master Instansi & Perusahaan**:
  - Form tambah: `grid-cols-1 sm:grid-cols-2` di mobile/iPad, sejajar di desktop.
  - Daftar data: **Card List (`md:hidden`)** di mobile + **Tabel (`hidden md:block`)** di iPad/Desktop (kolom *Alamat* tersembunyi di `md` sempit, muncul penuh di `lg`).

### 4.10 Komponen Bersama (`AccessDenied`, `Badges`, `Dialog` & `AlertDialog`)
**File:** `src/components/shared/access-denied.tsx`, `src/components/shared/badges.tsx`
- **AccessDenied**: Padding `p-3 sm:p-4`, tombol *Kembali* dan *Uji sebagai Admin* stack penuh (`w-full sm:w-auto`) di layar `< 480px`.
- **StatusBadge & DeadlineBadge**: Gunakan `whitespace-nowrap` agar label status tidak terpecah menjadi dua baris di dalam kartu mobile maupun sel tabel iPad.
- **Semua Dialog & AlertDialog**: Pastikan lebar aman `w-[calc(100vw-1.5rem)]` dan `max-h-[88vh] overflow-y-auto` agar tombol konfirmasi di footer dialog tidak terdorong keluar layar saat keyboard HP muncul.

---

## 5. Urutan Implementasi (Tahapan Pengerjaan)

| Tahap | Lingkup | Prioritas | Estimasi |
| :---: | :--- | :---: | :---: |
| **1** | Shell Global (`app-sidebar.tsx` auto-close di mobile, `topbar.tsx` lebar popover aman, `layout.tsx` padding adaptif) & `login/page.tsx` | Tinggi | 1 sesi |
| **2** | `/pekerjaan` (Mobile Card List, Filter Drawer `Sheet`, kolom adaptif iPad vs Desktop, `PdfPreviewDialog` scroll aman) | Tinggi | 1 sesi |
| **3** | `/dashboard` & `dashboard-charts.tsx` (filter grid mobile, `YAxis` adaptif mobile, tinggi chart & KPI kompak) | Tinggi | 1 sesi |
| **4** | `pekerjaan-form.tsx` & `/pekerjaan/[id]` (`sticky` save bar mobile, `inputMode="numeric"`, ukuran sentuh `h-10`, lightbox aman) | Sedang | 1 sesi |
| **5** | `/notifikasi`, `/admin/users`, `/admin/pengaturan` (Tabs horizontal scroll, Mobile Card List untuk User & Master Data) | Sedang | 1 sesi |
| **6** | Pengujian visual lintas ukuran layar + `npm run build` | Wajib | 1 sesi |

---

## 6. Checklist Verifikasi Lintas Device

Uji manual menggunakan Chrome DevTools Device Mode pada ukuran berikut:

- [ ] **Mobile Kecil (`360 × 740`)** — tidak ada horizontal scroll halaman, popover & dialog tidak terpotong layar, semua teks terbaca tanpa tumpang tindih.
- [ ] **Mobile Standar (`390 × 844` — iPhone)** — input tidak memicu auto-zoom iOS, sidebar drawer terbuka/tertutup mulus saat pindah menu, card list `/pekerjaan` nyaman discroll.
- [ ] **iPad Portrait (`768 × 1024`)** — grafik tidak terhimpit, tabel `/pekerjaan` rapi tanpa scroll samping berlebihan, grid form & detail proporsional.
- [ ] **iPad Landscape (`1024 × 768`)** — transisi ke mode desktop mulus, KPI 4 kolom terbaca jelas, filter 1–2 baris rapi.
- [ ] **Desktop (`1280 × 720` & `1440 × 900`)** — tabel 10 kolom lengkap terlihat utuh, whitespace seimbang, tidak ada tombol ganda atau pintasan berlebih.
- [ ] **Dark Mode & Light Mode** — kontras warna (`digsain.md`) tetap jelas di seluruh ukuran layar.
- [ ] **Build Produksi** — `npx tsc --noEmit` & `npm run build` lulus tanpa error.
