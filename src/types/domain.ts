export type UserRole = "admin" | "operator" | "observer";

export type PekerjaanKategori = "PENGADAAN_BARANG_JASA" | "REHAB_RENOVASI";

export type PekerjaanStatus =
  | "DRAFT"
  | "BERJALAN"
  | "TERKENDALA"
  | "SELESAI"
  | "DIBATALKAN";

export type DeadlineLevel =
  | "AMAN"
  | "H7"
  | "H3"
  | "H0"
  | "OVERDUE"
  | "SELESAI"
  | "DIBATALKAN";

export type NotifLevel = "H7" | "H3" | "H0" | "OVERDUE";

export type DokumenKelengkapanJenis =
  | "LAPORAN"
  | "SHOP_DRAWING"
  | "AS_BUILT_DRAWING"
  | "CCO";

export type NotifPengajuanEvent =
  | "DIAJUKAN"
  | "DIEDIT_ADMIN"
  | "PERLU_REVISI"
  | "REVISI_DIKIRIM"
  | "DISETUJUI"
  | "DITOLAK"
  | "DIBATALKAN";

export interface UserAccount {
  id: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  banned: boolean;
  createdAt: string;
}

export interface Instansi {
  id: string;
  nama: string;
  kode: string;
  createdAt: string;
}

export interface Perusahaan {
  id: string;
  nama: string;
  kontak: string;
  alamat: string;
  createdAt: string;
}

export interface PekerjaanGambar {
  id: string;
  pekerjaanId: string;
  fileUrl: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  caption: string;
  urutan: number;
  uploadedBy: string;
  createdAt: string;
}

export interface PekerjaanDokumentasi {
  id: string;
  pekerjaanId: string;
  fileUrl: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  urutan: number;
  uploadedBy: string;
  createdAt: string;
}

export interface PekerjaanDokumenKelengkapan {
  id: string;
  pekerjaanId: string;
  jenis: DokumenKelengkapanJenis;
  fileUrl: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  urutan: number;
  uploadedBy: string;
  createdAt: string;
}

export interface PekerjaanRiwayat {
  id: string;
  pekerjaanId: string;
  bobotLama: number;
  bobotBaru: number;
  statusLama: PekerjaanStatus;
  statusBaru: PekerjaanStatus;
  catatan: string;
  changedBy: string;
  createdAt: string;
}

export interface Pekerjaan {
  id: string;
  kategori: PekerjaanKategori;
  nomer: string;
  namaPekerjaan: string;
  instansiId: string;
  perusahaanId: string;
  nomorSpk?: string | null;
  jaminanPelaksanaan?: string | null;
  jaminanPelaksanaanFileName?: string | null;
  jaminanPelaksanaanFileUrl?: string | null;
  jaminanPemeliharaan?: string | null;
  jaminanPemeliharaanFileName?: string | null;
  jaminanPemeliharaanFileUrl?: string | null;
  noSpm?: string | null;
  noSp2d?: string | null;
  bpjsKetenagakerjaan?: string | null;
  bpjsKetenagakerjaanFileName?: string | null;
  bpjsKetenagakerjaanFileUrl?: string | null;
  rabNominal: number;
  rabFileName?: string | null;
  rabFileUrl?: string | null;
  dokumentasiFileName?: string | null;
  dokumentasiFileUrl?: string | null;
  nilaiKontrak: number;
  masaMulai: string; // YYYY-MM-DD
  masaSelesai: string; // YYYY-MM-DD
  bobotProgres: number; // 0 - 100
  status: PekerjaanStatus;
  keterangan: string;
  gambar: PekerjaanGambar[];
  dokumentasi?: PekerjaanDokumentasi[];
  dokumenKelengkapan?: PekerjaanDokumenKelengkapan[];
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface NotifikasiMasa {
  id: string;
  pekerjaanId: string;
  level: NotifLevel;
  targetDate: string; // masa_selesai saat dibuat
  pesan: string;
  isRead: boolean;
  readAt: string | null;
  readBy: string | null;
  createdAt: string;
}

export interface PengaturanSistem {
  thresholdPeringatan: number; // default 7 hari (H-7)
  thresholdKritis: number; // default 3 hari (H-3)
  highlightBarisKritis: boolean;
  kopNamaInstansi: string;
  kopSubjudul: string;
  kopAlamat: string;
  kopKota: string;
  kopNamaPejabat: string;
  kopJabatanPejabat: string;
  kopNipPejabat: string;
  prefixNomorOtomatis: string;
  prefixNomorPbj?: string;
  prefixNomorRehab?: string;
}

export type PengajuanTipe = "UBAH" | "HAPUS";

export type PengajuanStatus =
  | "MENUNGGU"
  | "PERLU_REVISI"
  | "DISETUJUI"
  | "DITOLAK"
  | "DIBATALKAN";

export type PengajuanFieldKind =
  | "text"
  | "money"
  | "percent"
  | "date"
  | "status"
  | "kategori"
  | "file"
  | "relation"
  | "gambar"
  | "dokumentasi";

export interface PengajuanFieldDiff {
  field: string;
  label: string;
  sebelum: string;
  sesudah: string;
  kind: PengajuanFieldKind;
  changed: boolean;
  sebelumUrl?: string | null;
  sesudahUrl?: string | null;
  gambarAdded?: number;
  gambarRemoved?: number;
  captionChanged?: number;
  dokumentasiAdded?: number;
  dokumentasiRemoved?: number;
  kelengkapanAdded?: number;
  kelengkapanRemoved?: number;
}

export interface PengajuanGambarItem {
  id?: string;
  fileUrl: string;
  fileName: string;
  caption: string;
}

export interface PengajuanDokumentasiItem {
  id?: string;
  fileUrl: string;
  fileName: string;
  mimeType?: string;
  fileSize?: number;
}

export interface PengajuanGambarCaptionDiff {
  fileUrl: string;
  fileName: string;
  sebelum: string;
  sesudah: string;
}

export interface PengajuanPerubahan {
  id: string;
  pekerjaanId: string;
  tipe: PengajuanTipe;
  status: PengajuanStatus;
  diajukanOleh: string;
  alasanPengajuan: string;
  dataSebelum: PekerjaanInput;
  dataUsulan: PekerjaanInput | null;
  daftarPerubahan: PengajuanFieldDiff[];
  baseUpdatedAt: string;
  ditinjauOleh: string | null;
  catatanAdmin: string;
  catatanRevisiField?: Record<string, string>;
  dieditOlehAdmin?: boolean;
  adminEditedAt?: string | null;
  adminEditedBy?: string | null;
  ditinjauAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotifikasiPengajuan {
  id: string;
  pengajuanId: string;
  pekerjaanId: string;
  penerimaUserId: string;
  event: NotifPengajuanEvent;
  judul: string;
  pesan: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface PekerjaanInput {
  kategori: PekerjaanKategori;
  nomer: string;
  namaPekerjaan: string;
  instansiId: string;
  perusahaanId: string;
  nomorSpk?: string | null;
  jaminanPelaksanaan?: string | null;
  jaminanPelaksanaanFileName?: string | null;
  jaminanPelaksanaanFileUrl?: string | null;
  jaminanPemeliharaan?: string | null;
  jaminanPemeliharaanFileName?: string | null;
  jaminanPemeliharaanFileUrl?: string | null;
  noSpm?: string | null;
  noSp2d?: string | null;
  bpjsKetenagakerjaan?: string | null;
  bpjsKetenagakerjaanFileName?: string | null;
  bpjsKetenagakerjaanFileUrl?: string | null;
  rabNominal: number;
  rabFileName?: string | null;
  rabFileUrl?: string | null;
  dokumentasiFileName?: string | null;
  dokumentasiFileUrl?: string | null;
  nilaiKontrak: number;
  masaMulai: string;
  masaSelesai: string;
  bobotProgres: number;
  status: PekerjaanStatus;
  keterangan: string;
  catatanPerubahan?: string;
  gambar: Omit<PekerjaanGambar, "pekerjaanId">[];
  dokumentasi?: Omit<PekerjaanDokumentasi, "pekerjaanId">[];
  dokumenKelengkapan?: Omit<PekerjaanDokumenKelengkapan, "pekerjaanId">[];
}

export interface DeadlineInfo {
  sisaHari: number;
  durasiHari: number;
  level: DeadlineLevel;
  label: string;
  shortLabel: string;
}

export interface DemoDatabase {
  users: UserAccount[];
  instansi: Instansi[];
  perusahaan: Perusahaan[];
  pekerjaan: Pekerjaan[];
  riwayat: PekerjaanRiwayat[];
  notifikasi: NotifikasiMasa[];
  notifikasiPengajuan?: NotifikasiPengajuan[];
  pengajuan: PengajuanPerubahan[];
  pengaturan: PengaturanSistem;
}
