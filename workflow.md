# Alur Kerja Sistem Pencatatan Pekerjaan

Dokumen ini menjelaskan alur penggunaan a pencatatan dan monitoring pekerjaan untuk **User Input** dan **Admin**.

## Diagram Alur Kerja (Workflow)

```mermaid
flowchart TD
    Start(["Mulai"]) --> Login["Login ke Sistem"]
    Login --> CekRole{"Pilih Akses Role"}

    %% Alur User Input
    CekRole -->|"User Input"| MenuInput["Halaman Pencatatan Data"]
    MenuInput --> InputData["Input Data Pekerjaan:
    Nomer, Nama Pekerjaan, Instansi,
    Gambar, RAB, Perusahaan,
    Nilai, Masa, Bobot, Status"]
    InputData --> Simpan["Simpan Data ke Sistem"]
    Simpan --> UpdateData["Update Progres Berkala
    (Bobot, Gambar, Status)"]

    %% Alur Sistem Notifikasi Masa
    Simpan --> CekMasa{"Sistem Cek Batas Masa"}
    CekMasa -->|"Mendekati / Lewat Tenggat"| Notif["Kirim Notifikasi Masa ke Admin"]
    CekMasa -->|"Masih Aman"| Dashboard

    %% Alur Admin
    CekRole -->|"Admin"| Dashboard["Dashboard Halaman Admin"]
    Notif --> Dashboard
    Dashboard --> Pantau["Pantau Trafik & Bobot Progres
    (Grafik dan Angka)"]
    Pantau --> CekNotif["Cek Daftar Peringatan Masa"]
    CekNotif --> Export{"Butuh Laporan?"}
    Export -->|"Ya"| Download["Download Excel atau PDF"]
    Export -->|"Tidak"| Selesai(["Selesai"])
    Download --> Selesai
    UpdateData --> Selesai
```

## Penjelasan Alur 

### 1. Masuk ke Sistem (Login)
Pengguna masuk menggunakan akun masing-masing. Sistem secara otomatis membedakan tampilan dan hak akses antara **User Input** dan **Admin**.

### 2. Aktivitas User Input (Staf / Operator)
- Mengisi formulir pencatatan pekerjaan yang terdiri dari 10 data:
  1. Nomer
  2. Nama Pekerjaan
  3. Instansi
  4. Gambar
  5. RAB
  6. Perusahaan
  7. Nilai
  8. Masa
  9. Bobot
  10. Status
- Memperbarui data secara berkala jika ada progres baru (misalnya menaikkan persentase **bobot**, menambah **gambar**, atau mengubah **status**).

### 3. Pengecekan Otomatis oleh Sistem (Notifikasi Masa)
- Sistem memantau kolom **Masa** pada setiap pekerjaan.
- Jika ada pekerjaan yang mendekati batas waktu (atau melewati tenggat) namun belum selesai, sistem otomatis memunculkan **Notifikasi Masa** di halaman Admin.

### 4. Aktivitas Admin (Monitoring & Laporan)
- Melihat ringkasan **trafik** dan **bobot progres** dalam bentuk **grafik dan angka** agar kondisi seluruh pekerjaan langsung terlihat.
- Memeriksa **notifikasi masa** untuk segera menindaklanjuti pekerjaan yang hampir habis waktunya.
- Mengunduh (**download**) rekap data ke format **Excel** atau **PDF** kapan saja dibutuhkan.
