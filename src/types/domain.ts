export type UserRole = "admin" | "operator";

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

export interface UserAccount {
  id: string;
  name: string;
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
  nomer: string;
  namaPekerjaan: string;
  instansiId: string;
  perusahaanId: string;
  rabNominal: number;
  rabFileName?: string | null;
  rabFileUrl?: string | null;
  nilaiKontrak: number;
  masaMulai: string; // YYYY-MM-DD
  masaSelesai: string; // YYYY-MM-DD
  bobotProgres: number; // 0 - 100
  status: PekerjaanStatus;
  keterangan: string;
  gambar: PekerjaanGambar[];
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
}

export interface PekerjaanInput {
  nomer: string;
  namaPekerjaan: string;
  instansiId: string;
  perusahaanId: string;
  rabNominal: number;
  rabFileName?: string | null;
  rabFileUrl?: string | null;
  nilaiKontrak: number;
  masaMulai: string;
  masaSelesai: string;
  bobotProgres: number;
  status: PekerjaanStatus;
  keterangan: string;
  catatanPerubahan?: string;
  gambar: Omit<PekerjaanGambar, "pekerjaanId">[];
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
  pengaturan: PengaturanSistem;
}
