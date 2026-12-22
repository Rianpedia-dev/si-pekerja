# Rencana Implementasi: Fitur Pengajuan & Persetujuan Perubahan
**(Izin Edit, Ubah, Tambah Lampiran, & Hapus oleh Operator → Review & Persetujuan Admin)**

> [!IMPORTANT]
> Dokumen ini mengusulkan alur **Maker–Checker (Usulan Perubahan)** yang jauh lebih rapi, aman, dan mudah dipahami dibanding sistem "minta buka kunci lalu edit belakangan". Dengan pola ini, **Operator langsung mengisi perubahan pada form yang sama → dikirim ke Admin → Admin melihat persis apa yang berubah (Sebelum vs Sesudah) → 1 klik Setujui atau Tolak**.

---

## 1. Alur Kerja (Workflow) yang Mudah Dipahami

```mermaid
flowchart TD
    O["Operator membuka Detail Pekerjaan miliknya"] --> A{"Pilih Aksi"}
    A -->|"Ajukan Perubahan (Edit / Ubah / Tambah)"| F["Form Perubahan (sama dengan form input)<br/>+ wajib isi Alasan Perubahan"]
    A -->|"Ajukan Hapus"| D["Dialog Hapus<br/>+ wajib isi Alasan Hapus"]

    F --> S["Tersimpan sebagai status: MENUNGGU<br/>(Data asli belum berubah)"]
    D --> S

    S --> N["Badge jumlah muncul di Sidebar<br/>menu: Pengajuan"]
    N --> AD["Admin membuka halaman Pengajuan"]
    AD --> R["Lihat Detail & Perbandingan<br/>SEBELUM → SESUDAH"]

    R -->|"Setujui & Terapkan"| OK["Perubahan / Hapus diterapkan otomatis<br/>+ tercatat di Riwayat Progres<br/>+ status berubah DISETUJUI"]
    R -->|"Tolak + Catatan"| RJ["Data asli tetap aman<br/>+ status berubah DITOLAK<br/>+ Operator melihat alasan penolakan"]
```

### Mengapa pola ini paling enak untuk semua user?
- **Bagi Operator:** tidak perlu bolak-balik chat Admin atau menunggu "izin dibuka". Sekali isi perubahan/lampiran, langsung kirim dan pantau statusnya (`Menunggu` / `Disetujui` / `Ditolak`).
- **Bagi Admin:** tidak perlu menebak-nebak *"tadi yang diubah apa saja?"* karena sistem otomatis menampilkan **daftar perubahan berdampingan (Sebelum → Sesudah)** termasuk foto yang ditambah/dihapus dan file lampiran baru.
- **Data tetap aman:** sebelum Admin menekan **Setujui**, data utama di tabel, Dashboard, dan laporan Excel/PDF **tidak akan berubah**.
- **Anti-duplikat / Anti-konflik:** jika 1 pekerjaan sudah punya pengajuan berstatus `MENUNGGU`, Operator diarahkan untuk melihat/membatalkan pengajuan itu dulu sebelum membuat pengajuan baru pada data yang sama.

---

## 2. Aturan Hak Akses (RBAC)

| Aksi | Operator (Pemilik Data) | Operator (Bukan Pemilik) | Admin |
|---|---|---|---|
| Input pekerjaan baru | ✅ Langsung | ✅ Langsung | ✅ Langsung |
| Edit / Hapus langsung | ❌ Tidak bisa | ❌ Tidak bisa | ✅ Langsung |
| Ajukan Perubahan (Edit/Ubah/Tambah Foto/Lampiran) | ✅ Bisa | ❌ Diblokir | — (langsung edit) |
| Ajukan Hapus | ✅ Bisa | ❌ Diblokir | — (langsung hapus) |
| Batalkan Pengajuan (`MENUNGGU`) | ✅ Milik sendiri | ❌ | ❌ |
| Lihat daftar & status Pengajuan | ✅ Milik sendiri | ❌ | ✅ Semua |
| Setujui / Tolak Pengajuan | ❌ | ❌ | ✅ Bisa |

> **Tambahan keamanan:** jika Admin sudah mengedit data asli sementara pengajuan Operator masih `MENUNGGU`, sistem menampilkan peringatan **"Data asli telah berubah sejak pengajuan dibuat"** (berdasarkan `base_updated_at`) saat Admin meninjau pengajuan agar Admin tidak tidak sengaja menimpa perubahan terbaru.

---

## 3. Rancangan Database (`src/db/schema.ts`)

Buat **1 tabel baru** bernama `pengajuan_perubahan` + **2 enum baru**:

### Enum
```ts
export const pengajuanTipeEnum = pgEnum("pengajuan_tipe", [
  "UBAH",   // Mencakup edit field, ubah nilai/status/bobot, tambah/hapus gambar & lampiran
  "HAPUS",  // Permintaan soft-delete data pekerjaan
]);

export const pengajuanStatusEnum = pgEnum("pengajuan_status", [
  "MENUNGGU",
  "DISETUJUI",
  "DITOLAK",
  "DIBATALKAN",
]);
```

### Kolom Tabel `pengajuan_perubahan`
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | `uuid` PK | UUIDv7 (`generateUuidV7()`) |
| `pekerjaan_id` | `uuid` FK → `pekerjaan.id` | Data yang diajukan (`onDelete: "cascade"`) |
| `tipe` | `pengajuan_tipe` | `UBAH` atau `HAPUS` |
| `status` | `pengajuan_status` | Default `MENUNGGU` |
| `diajukan_oleh` | `text` FK → `user.id` | Operator pengaju |
| `alasan_pengajuan` | `text` | Wajib diisi Operator (min. 5 karakter) |
| `data_sebelum` | `jsonb` | Snapshot `PekerjaanInput` saat pengajuan dibuat |
| `data_usulan` | `jsonb` (nullable) | Snapshot `PekerjaanInput` hasil ubahan (`null` jika `HAPUS`) |
| `daftar_perubahan` | `jsonb` | Ringkasan field yang berubah (`[{ field, label, sebelum, sesudah }]`) |
| `base_updated_at` | `timestamptz` | `pekerjaan.updated_at` saat pengajuan dibuat (deteksi konflik) |
| `ditinjau_oleh` | `text` FK → `user.id` (nullable) | Admin yang menyetujui/menolak |
| `catatan_admin` | `text` | Alasan penolakan atau catatan persetujuan |
| `ditinjau_at` | `timestamptz` (nullable) | Waktu review Admin |
| `created_at` | `timestamptz` | Waktu pengajuan dikirim |
| `updated_at` | `timestamptz` | Waktu pembaruan terakhir |

### Index & Constraint
- `idx_pengajuan_status_created` pada `(status, created_at)`
- `idx_pengajuan_pekerjaan` pada `(pekerjaan_id)`
- `idx_pengajuan_pengaju` pada `(diajukan_oleh, created_at)`
- Partial unique index `uq_pengajuan_pending_per_pekerjaan` pada `(pekerjaan_id)` `WHERE status = 'MENUNGGU'` (maks. 1 pengajuan aktif per pekerjaan agar tidak bentrok)

---

## 4. Rancangan Tampilan UI (Bersih, Ringkas, Responsif)

### A. Sidebar (`src/components/layout/app-sidebar.tsx`)
Tambahkan **1 menu** saja di bagian `Menu` (terlihat untuk Admin & Operator):
- **`Pengajuan`** (ikon `GitPullRequest` atau `FileClock`) → route `/pengajuan`
- **Badge angka merah/kuning:**
  - Untuk **Admin:** jumlah pengajuan berstatus `MENUNGGU`.
  - Untuk **Operator:** tidak perlu badge ramai (opsional: titik indikator jika ada pengajuan yang baru disetujui/ditolak).

### B. Halaman Detail Pekerjaan (`src/app/(app)/pekerjaan/[id]/page.tsx`)
- Untuk **Operator (pemilik data)**:
  - Ganti alert pasif *"hubungi Administrator"* dengan bar aksi yang jelas:
    - Tombol **`Ajukan Perubahan`** → mengarah ke `/pekerjaan/[id]/ajukan`.
    - Tombol **`Ajukan Hapus`** → membuka dialog input alasan hapus.
  - Jika sudah ada pengajuan `MENUNGGU` pada pekerjaan ini:
    - Tampilkan **banner kuning/biru**: *"Anda memiliki pengajuan perubahan yang sedang menunggu persetujuan Admin."* + tombol **`Lihat Pengajuan`** & **`Batalkan`**.
  - Jika pengajuan terakhir baru saja `DITOLAK`:
    - Tampilkan info singkat + catatan Admin agar Operator tahu apa yang harus diperbaiki.
- Untuk **Admin**:
  - Jika ada pengajuan `MENUNGGU` pada pekerjaan tersebut, tampilkan **banner notifikasi** di atas detail: *"Ada pengajuan perubahan dari {nama operator}"* + tombol **`Tinjau Sekarang`** menuju `/pengajuan/[id]`.

### C. Halaman Ajukan Perubahan (`src/app/(app)/pekerjaan/[id]/ajukan/page.tsx`)
- Menggunakan kembali komponen **`<PekerjaanForm />`** (tampilan 1 halaman yang sudah akrab bagi Operator, zero UI duplikat!).
- Tambah mode baru: `mode="request_change"`.
- Tambahkan 1 kartu/kotak wajib **`Alasan Perubahan`** di atas/dalam form (placeholder: *"cth: Revisi nilai kontrak sesuai adendum SPK & tambah foto progres terbaru"*).
- Tombol utama berubah dari **`Simpan`** menjadi **`Kirim Pengajuan`**.
- **Deteksi tidak ada perubahan:** jika Operator menekan **Kirim Pengajuan** tanpa mengubah apa pun, tampilkan toast *"Belum ada perubahan yang dilakukan pada data."*

### D. Halaman Daftar Pengajuan (`/pengajuan`)
- **Tab Filter:** `Menunggu` | `Disetujui` | `Ditolak` | `Semua` (scrollable horizontal di mobile).
- **Filter Tipe:** `Semua` | `Perubahan` | `Hapus`.
- **Tampilan Desktop/iPad:** tabel bersih dengan pembatas vertikal & wrapping penuh:
  `No. Pekerjaan` | `Nama Pekerjaan` | `Tipe` | `Ringkasan Perubahan` *(cth: "3 perubahan: Nilai, Bobot, +1 Foto")* | `Pengaju` | `Tanggal` | `Status` | `Aksi`.
- **Tampilan Mobile (< md):** kartu ringkas yang mudah dibaca dengan badge status bersih (`Menunggu`, `Disetujui`, `Ditolak`, `Dibatalkan`).

### E. Halaman Detail & Review Pengajuan (`/pengajuan/[id]`)
Ini halaman inti agar Admin bisa melihat **persis** apa saja yang diubah:
1. **Header Ringkas:** Badge Tipe (`Perubahan` / `Hapus`), Status (`Menunggu` / `Disetujui` / `Ditolak`), Nama & No. Pekerjaan, Pengaju, Tanggal Pengajuan, dan kotak **`Alasan dari Operator`**.
2. **Banner Peringatan Konflik (jika `base_updated_at !== pekerjaan.updatedAt`):** mengingatkan Admin bahwa data asli sudah diubah sejak pengajuan dikirim.
3. **Untuk Tipe `UBAH` — Kartu Perbandingan Perubahan (Diff View):**
   - Header dengan jumlah perubahan (`3 kolom berubah`) + toggle **`Hanya yang berubah`** (default ON) / **`Tampilkan semua`**.
   - **Tabel Diff** (atau **kartu tumpuk di mobile**):
     - Kolom: `Kolom` | `Sebelum (Data Saat Ini)` | `Sesudah (Usulan Operator)`
     - Baris nilai lama diberi aksen merah lembut (`bg-rose-50`), nilai baru hijau lembut (`bg-emerald-50`).
     - Format otomatis ramah manusia:
       - `rabNominal` / `nilaiKontrak` → `Rp 500.000.000`
       - `bobotProgres` → `55,0%`
       - `masaMulai` / `masaSelesai` → `19 Des 2026`
       - `instansiId` / `perusahaanId` → **nama** instansi/perusahaan (bukan UUID!)
       - `kategori` → `Pengadaan Barang & Jasa` / `Rehab & Renovasi`
       - `status` → label Bahasa Indonesia (`Berjalan`, `Selesai`, dll.)
       - `rabFileName` / `dokumentasiFileName` → nama file + tombol **Unduh/Lihat** file lama & baru.
   - **Diff Galeri Gambar (jika ada foto ditambah/dihapus/diubah caption):**
     - Strip **`+ Foto Ditambahkan`** (border hijau)
     - Strip **`- Foto Dihapus`** (border merah)
     - Strip **`Caption Diubah`** (teks lama → baru)
4. **Untuk Tipe `HAPUS`:**
   - Kartu ringkasan data yang diminta dihapus (`No`, `Nama`, `Instansi`, `Perusahaan`, `Nilai`, `Status`) + alasan Operator.
5. **Panel Keputusan Admin (Sticky / Jelas di Bawah untuk status `MENUNGGU`):**
   - Kolom **`Catatan Admin`** (opsional saat Setujui, **wajib min. 3 karakter saat Tolak**).
   - 2 tombol jelas: **`Tolak Pengajuan`** (merah outline) dan **`Setujui & Terapkan`** (hijau/biru utama + konfirmasi `AlertDialog`).
6. **Untuk Operator pada pengajuan `MENUNGGU`:**
   - Tombol **`Batalkan Pengajuan`** di bagian bawah.

---

## 5. Penanganan Teknis Penting (Anti-Bug)

1. **Transaksi Atomik saat Admin Menyetujui (`db.transaction`):**
   - Update `pekerjaan` + sinkronisasi `pekerjaan_gambar` + tambah log `pekerjaan_riwayat` (catatan: *"Disetujui dari pengajuan {nama operator}: {alasan}"*) + update `pengajuan_perubahan.status = 'DISETUJUI'` dijalankan dalam **1 transaksi**. Jika salah satu gagal, semua otomatis rollback.
2. **Keamanan Nomor Unik (`nomer`):**
   - Jika Operator mengusulkan perubahan `nomer`, cek duplikasi `nomer` baik saat **mengajukan** maupun saat **Admin menyetujui**.
3. **Upload File/Gambar Aman:**
   - File baru yang diunggah Operator pada form ajukan perubahan langsung tersimpan di Supabase Storage (seperti upload biasa), tetapi **belum dikaitkan** ke tabel `pekerjaan` / `pekerjaan_gambar` sampai Admin menyetujui.
4. **Notifikasi Masa Tetap Sinkron:**
   - Setelah Admin menyetujui perubahan (mis. ubah `masaSelesai`, `bobotProgres`, atau `status`) atau menghapus pekerjaan, jalankan `syncDeadlineNotifications()` dan `revalidatePath` ke `/dashboard`, `/pekerjaan`, `/pekerjaan/[id]`, `/notifikasi`, dan `/pengajuan`.
5. **Helper Diff Murni (`src/lib/diff-pekerjaan.ts`):**
   - Fungsi murni tanpa ketergantungan DB/React sehingga sangat mudah diuji dengan unit test (Vitest) dan konsisten dipakai di server action maupun komponen UI.

---

## 6. Tahap Implementasi File demi File

1. **Tahap 1 — Database & Migrasi**
   - `src/db/schema.ts`: tambah `pengajuanTipeEnum`, `pengajuanStatusEnum`, tabel `pengajuanPerubahan`, index & partial unique index.
   - Generate & terapkan migrasi `drizzle/0003_add_pengajuan_perubahan.sql` ke Supabase.
2. **Tahap 2 — Tipe, Helper Diff & Validator**
   - `src/types/domain.ts`: tambah `PengajuanTipe`, `PengajuanStatus`, `PengajuanFieldDiff`, `PengajuanPerubahan`.
   - `src/lib/format.ts`: tambah `PENGAJUAN_STATUS_META` & `PENGAJUAN_TIPE_META`.
   - `src/lib/diff-pekerjaan.ts`: helper pembanding field teks/nominal/tanggal/relasi/lampiran/gambar.
   - `src/lib/validators/pengajuan.ts`: schema Zod untuk ajukan ubah, ajukan hapus, review admin, dan batalkan.
3. **Tahap 3 — Query & Server Actions**
   - `src/lib/db-queries.ts`: muat `pengajuan` sesuai role (Admin semua, Operator milik sendiri) ke dalam snapshot & helper `pendingPengajuanCount`.
   - `src/actions/pengajuan.actions.ts`:
     - `createPengajuanUbahAction`
     - `createPengajuanHapusAction`
     - `cancelPengajuanAction`
     - `approvePengajuanAction` (Admin only, atomik)
     - `rejectPengajuanAction` (Admin only, wajib catatan)
   - `src/components/providers/app-store.tsx`: expose state `pendingPengajuanCount` dan fungsi wrapper action.
4. **Tahap 4 — UI & Navigasi**
   - `src/components/shared/badges.tsx`: tambah `PengajuanStatusBadge` & `PengajuanTipeBadge` (bersih tanpa titik/ikon sesuai gaya terbaru).
   - `src/components/layout/app-sidebar.tsx` & `src/components/layout/topbar.tsx`: tambah menu **`Pengajuan`** + badge jumlah pending untuk Admin + judul halaman `/pengajuan`.
   - `src/components/pekerjaan/pekerjaan-form.tsx`: tambah dukungan `mode="request_change"` + kolom `Alasan Perubahan` wajib.
   - `src/app/(app)/pekerjaan/[id]/ajukan/page.tsx`: halaman form pengajuan perubahan khusus Operator pemilik data.
   - `src/app/(app)/pekerjaan/[id]/page.tsx`: tombol **`Ajukan Perubahan`** & **`Ajukan Hapus`** + banner status pengajuan.
   - `src/app/(app)/pengajuan/page.tsx`: halaman daftar & filter pengajuan.
   - `src/app/(app)/pengajuan/[id]/page.tsx`: halaman detail & perbandingan **Sebelum vs Sesudah** + tombol Setujui/Tolak/Batalkan.
5. **Tahap 5 — Unit Test & Verifikasi Penuh**
   - `tests/lib/diff-pekerjaan.test.ts` (semua skenario diff teks, angka, tanggal, foto, file).
   - `tests/actions/pengajuan.actions.test.ts` (RBAC ketat, anti-duplikat, approve atomik, reject wajib catatan, cancel pemilik saja, bukan pemilik diblokir).
   - Jalankan `npm run lint`, `npx tsc --noEmit`, `npm test`, dan `npm run build`.

---

## 7. Keputusan Kecil untuk Dikonfirmasi (Opsional)

1. **Aksi yang boleh diajukan Operator:** selain `Edit / Ubah / Tambah Foto & Lampiran` dan `Hapus`, apakah Operator juga perlu tombol **`+ Ajukan Tambah`** khusus untuk data pekerjaan baru, atau **input pekerjaan baru tetap langsung tersimpan** seperti sekarang? *(Rekomendasi: input baru tetap langsung tersimpan seperti sekarang, izin hanya untuk mengubah/menambah lampiran/menghapus data yang sudah tersimpan.)*
2. **Alasan saat Admin Menolak:** setuju dibuat **wajib diisi** agar Operator jelas memahami kekurangannya? *(Rekomendasi: wajib min. 3 karakter.)*
3. **Batas waktu pengajuan:** apakah 1 pekerjaan cukup maksimal **1 pengajuan `MENUNGGU`** dalam satu waktu agar tidak bentrok? *(Rekomendasi: Ya.)*

Klik **Proceed** jika rencana ini sudah sesuai dan siap saya implementasikan secara bertahap!
