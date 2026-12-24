import type {
  PekerjaanKategori,
  PekerjaanStatus,
} from "@/types/domain";

/**
 * Data pekerjaan yang aman ditampilkan di halaman publik.
 * Sengaja tidak memuat data user, email, pengajuan, riwayat, notifikasi,
 * maupun URL lampiran RAB/dokumentasi.
 */
export interface PublicPekerjaan {
  id: string;
  kategori: PekerjaanKategori;
  nomer: string;
  namaPekerjaan: string;
  instansiId: string;
  perusahaanId: string;
  nomorSpk: string | null;
  hasJaminanPelaksanaan: boolean;
  hasJaminanPemeliharaan: boolean;
  noSpm: string | null;
  noSp2d: string | null;
  hasBpjsKetenagakerjaan: boolean;
  hasLaporan: boolean;
  hasShopDrawing: boolean;
  hasAsBuiltDrawing: boolean;
  hasCco: boolean;
  rabNominal: number;
  nilaiKontrak: number;
  masaMulai: string;
  masaSelesai: string;
  bobotProgres: number;
  status: PekerjaanStatus;
  hasRab: boolean;
  hasDokumentasi: boolean;
  thumbnailUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicInstansi {
  id: string;
  nama: string;
}

export interface PublicPerusahaan {
  id: string;
  nama: string;
}

export interface PublicPengaturan {
  thresholdPeringatan: number;
  thresholdKritis: number;
  highlightBarisKritis: boolean;
}

export interface PublicMonitoringData {
  pekerjaan: PublicPekerjaan[];
  instansi: PublicInstansi[];
  perusahaan: PublicPerusahaan[];
  pengaturan: PublicPengaturan;
  lastUpdatedAt: string | null;
}
