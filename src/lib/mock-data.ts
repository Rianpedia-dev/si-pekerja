import { addDays, subDays } from "date-fns";
import type {
  DemoDatabase,
  Pekerjaan,
  PekerjaanRiwayat,
  PengajuanPerubahan,
  NotifikasiMasa,
} from "@/types/domain";
import { computeDeadlineInfo, isNotifLevel, toISODate } from "@/lib/deadline";
import { diffPekerjaan, pekerjaanToInput } from "@/lib/diff-pekerjaan";
import { generateSvgPlaceholder } from "@/lib/format";

function daysOffset(offset: number): string {
  const base = new Date();
  return toISODate(offset >= 0 ? addDays(base, offset) : subDays(base, Math.abs(offset)));
}

function isoOffset(offset: number, hour = 9): string {
  const base = new Date();
  const d = offset >= 0 ? addDays(base, offset) : subDays(base, Math.abs(offset));
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
}

export function buildNotifikasiFromPekerjaan(
  pekerjaanList: Pekerjaan[],
  thresholds: { thresholdPeringatan: number; thresholdKritis: number },
  existing: NotifikasiMasa[] = []
): NotifikasiMasa[] {
  const existingKeys = new Set(
    existing.map((n) => `${n.pekerjaanId}::${n.level}::${n.targetDate}`)
  );
  const next = [...existing];

  pekerjaanList
    .filter((p) => !p.deletedAt)
    .forEach((p) => {
      const info = computeDeadlineInfo(
        p.masaMulai,
        p.masaSelesai,
        p.status,
        p.bobotProgres,
        thresholds
      );
      if (!isNotifLevel(info.level)) return;
      const key = `${p.id}::${info.level}::${p.masaSelesai}`;
      if (existingKeys.has(key)) return;

      const pesan =
        info.level === "OVERDUE"
          ? `Pekerjaan "${p.namaPekerjaan}" (${p.nomer}) telah melewati masa pelaksanaan selama ${Math.abs(info.sisaHari)} hari dengan bobot ${p.bobotProgres}%.`
          : info.level === "H0"
            ? `Pekerjaan "${p.namaPekerjaan}" (${p.nomer}) jatuh tempo HARI INI dengan bobot progres ${p.bobotProgres}%.`
            : info.level === "H3"
              ? `KRITIS: Pekerjaan "${p.namaPekerjaan}" (${p.nomer}) tersisa ${info.sisaHari} hari lagi (bobot ${p.bobotProgres}%). Segera tindak lanjuti.`
              : `Peringatan: Pekerjaan "${p.namaPekerjaan}" (${p.nomer}) mendekati akhir masa pelaksanaan (${info.sisaHari} hari lagi, bobot ${p.bobotProgres}%).`;

      next.unshift({
        id: `notif-${p.id}-${info.level}-${p.masaSelesai}`,
        pekerjaanId: p.id,
        level: info.level,
        targetDate: p.masaSelesai,
        pesan,
        isRead: false,
        readAt: null,
        readBy: null,
        createdAt: new Date().toISOString(),
      });
      existingKeys.add(key);
    });

  return next.sort((a, b) => {
    if (a.isRead !== b.isRead) return a.isRead ? 1 : -1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function createInitialDemoDatabase(): DemoDatabase {
  const users = [
    {
      id: "usr-admin-1",
      name: "Budi Santoso",
      email: "admin@sipekerja.go.id",
      role: "admin" as const,
      banned: false,
      createdAt: isoOffset(-180, 8),
    },
    {
      id: "usr-op-1",
      name: "Rina Lestari",
      email: "operator@sipekerja.go.id",
      role: "operator" as const,
      banned: false,
      createdAt: isoOffset(-150, 9),
    },
    {
      id: "usr-op-2",
      name: "Ahmad Fauzi",
      email: "ahmad.fauzi@sipekerja.go.id",
      role: "operator" as const,
      banned: false,
      createdAt: isoOffset(-95, 10),
    },
    {
      id: "usr-op-3",
      name: "Dedi Kurniawan",
      email: "dedi.k@sipekerja.go.id",
      role: "operator" as const,
      banned: true,
      createdAt: isoOffset(-210, 14),
    },
  ];

  const instansi = [
    {
      id: "ins-1",
      nama: "Dinas Pekerjaan Umum & Tata Ruang",
      kode: "DPUTR",
      createdAt: isoOffset(-200),
    },
    {
      id: "ins-2",
      nama: "Dinas Pendidikan & Kebudayaan",
      kode: "DISDIK",
      createdAt: isoOffset(-200),
    },
    {
      id: "ins-3",
      nama: "Dinas Kesehatan Daerah",
      kode: "DINKES",
      createdAt: isoOffset(-200),
    },
    {
      id: "ins-4",
      nama: "Badan Pengelolaan Keuangan & Aset",
      kode: "BPKAD",
      createdAt: isoOffset(-190),
    },
    {
      id: "ins-5",
      nama: "Dinas Komunikasi & Informatika",
      kode: "DISKOMINFO",
      createdAt: isoOffset(-185),
    },
  ];

  const perusahaan = [
    {
      id: "per-1",
      nama: "PT Karya Nusantara Konstruksi",
      kontak: "021-78891234",
      alamat: "Jl. Gatot Subroto No. 45, Jakarta Selatan",
      createdAt: isoOffset(-190),
    },
    {
      id: "per-2",
      nama: "CV Mitra Bangun Persada",
      kontak: "022-4231098",
      alamat: "Jl. Asia Afrika No. 112, Bandung",
      createdAt: isoOffset(-190),
    },
    {
      id: "per-3",
      nama: "PT Sinar Graha Mandiri",
      kontak: "024-3548871",
      alamat: "Jl. Pemuda No. 88, Semarang",
      createdAt: isoOffset(-180),
    },
    {
      id: "per-4",
      nama: "PT Tekno Solusi Digital",
      kontak: "021-52904411",
      alamat: "Jl. HR Rasuna Said Kav. 12, Jakarta",
      createdAt: isoOffset(-170),
    },
    {
      id: "per-5",
      nama: "CV Cipta Sarana Sejahtera",
      kontak: "031-5342210",
      alamat: "Jl. Basuki Rahmat No. 70, Surabaya",
      createdAt: isoOffset(-160),
    },
    {
      id: "per-6",
      nama: "PT Artha Jaya Infrastruktur",
      kontak: "0274-512344",
      alamat: "Jl. Malioboro No. 54, Yogyakarta",
      createdAt: isoOffset(-155),
    },
  ];

  const pekerjaan: Pekerjaan[] = [
    {
      id: "pkj-01",
      kategori: "REHAB_RENOVASI",
      nomer: "PKJ-2026-001",
      namaPekerjaan: "Rehabilitasi Gedung Utama SDN 01 Harapan",
      instansiId: "ins-2",
      perusahaanId: "per-2",
      nomorSpk: "SPK/001/DISDIK/2026",
      rabNominal: 850_000_000,
      rabFileName: "RAB-Rehab-SDN01.pdf",
      rabFileUrl: "#mock-rab-01",
      dokumentasiFileName: "Berita-Acara-Progress-SDN01.pdf",
      dokumentasiFileUrl: "#mock-dok-01",
      nilaiKontrak: 825_000_000,
      masaMulai: daysOffset(-120),
      masaSelesai: daysOffset(-5), // OVERDUE
      bobotProgres: 84,
      status: "TERKENDALA",
      keterangan: "Keterlambatan pengiriman rangka atap baja ringan dari supplier; sedang proses percepatan lembur.",
      gambar: [
        {
          id: "img-01-a",
          pekerjaanId: "pkj-01",
          fileUrl: generateSvgPlaceholder("Dokumentasi Lapangan 1", "Pemasangan Atap Baja Ringan — 84%", "#1d4ed8", 0),
          fileName: "progres-atap-sdn01.svg",
          mimeType: "image/svg+xml",
          fileSize: 420_000,
          caption: "Tahap pemasangan rangka atap sisi barat",
          urutan: 1,
          uploadedBy: "usr-op-1",
          createdAt: isoOffset(-8),
        },
        {
          id: "img-01-b",
          pekerjaanId: "pkj-01",
          fileUrl: generateSvgPlaceholder("Dokumentasi Lapangan 2", "Pengecatan Dinding Interior Ruang Kelas", "#0f766e", 1),
          fileName: "interior-kelas-sdn01.svg",
          mimeType: "image/svg+xml",
          fileSize: 380_000,
          caption: "Finishing dinding ruang kelas 4-6",
          urutan: 2,
          uploadedBy: "usr-op-1",
          createdAt: isoOffset(-6),
        },
      ],
      createdBy: "usr-op-1",
      updatedBy: "usr-op-1",
      createdAt: isoOffset(-130),
      updatedAt: isoOffset(-2),
      deletedAt: null,
    },
    {
      id: "pkj-02",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PKJ-2026-002",
      namaPekerjaan: "Peningkatan Jalan Poros Kecamatan Utara",
      instansiId: "ins-1",
      perusahaanId: "per-1",
      nomorSpk: "SPK/002/DPUPR/2026",
      rabNominal: 2_450_000_000,
      rabFileName: "RAB-Jalan-Utara.xlsx",
      rabFileUrl: "#mock-rab-02",
      dokumentasiFileName: "Laporan-Uji-Hotmix-Utara.pdf",
      dokumentasiFileUrl: "#mock-dok-02",
      nilaiKontrak: 2_390_000_000,
      masaMulai: daysOffset(-95),
      masaSelesai: daysOffset(2), // H-3 KRITIS
      bobotProgres: 91.5,
      status: "BERJALAN",
      keterangan: "Pengaspalan tahap akhir segmen KM 3.5 – KM 4.2, menunggu uji kepadatan.",
      gambar: [
        {
          id: "img-02-a",
          pekerjaanId: "pkj-02",
          fileUrl: generateSvgPlaceholder("Pengaspalan Hotmix", "Segmen KM 3.5 – 4.2 (91.5%)", "#0369a1", 0),
          fileName: "aspal-utara-91.svg",
          mimeType: "image/svg+xml",
          fileSize: 510_000,
          caption: "Hasil hamparan hotmix lajur kanan",
          urutan: 1,
          uploadedBy: "usr-op-1",
          createdAt: isoOffset(-3),
        },
      ],
      createdBy: "usr-op-1",
      updatedBy: "usr-admin-1",
      createdAt: isoOffset(-105),
      updatedAt: isoOffset(-1),
      deletedAt: null,
    },
    {
      id: "pkj-03",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PKJ-2026-003",
      namaPekerjaan: "Pengembangan Portal Layanan Satu Data Daerah",
      instansiId: "ins-5",
      perusahaanId: "per-4",
      nomorSpk: "SPK/003/DISKOM/2026",
      rabNominal: 680_000_000,
      rabFileName: "RAB-Portal-SatuData.pdf",
      rabFileUrl: "#mock-rab-03",
      dokumentasiFileName: "Dokumen-UAT-SatuData.pdf",
      dokumentasiFileUrl: "#mock-dok-03",
      nilaiKontrak: 645_000_000,
      masaMulai: daysOffset(-75),
      masaSelesai: daysOffset(5), // H-7 MENDEKATI
      bobotProgres: 88,
      status: "BERJALAN",
      keterangan: "Tahap UAT modul integrasi API dan penyusunan buku panduan admin.",
      gambar: [
        {
          id: "img-03-a",
          pekerjaanId: "pkj-03",
          fileUrl: generateSvgPlaceholder("Dashboard Satu Data", "UAT Modul Integrasi API — 88%", "#4f46e5", 1),
          fileName: "uat-satudata.svg",
          mimeType: "image/svg+xml",
          fileSize: 295_000,
          caption: "Sesi uji penerimaan pengguna bersama Diskominfo",
          urutan: 1,
          uploadedBy: "usr-op-2",
          createdAt: isoOffset(-4),
        },
      ],
      createdBy: "usr-op-2",
      updatedBy: "usr-op-2",
      createdAt: isoOffset(-85),
      updatedAt: isoOffset(-2),
      deletedAt: null,
    },
    {
      id: "pkj-04",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PKJ-2026-004",
      namaPekerjaan: "Pengadaan Alat Laboratorium Puskesmas Melati",
      instansiId: "ins-3",
      perusahaanId: "per-5",
      nomorSpk: "SPK/004/DINKES/2026",
      rabNominal: 520_000_000,
      rabFileName: "RAB-Alkes-Melati.pdf",
      rabFileUrl: "#mock-rab-04",
      dokumentasiFileName: "BAST-Alkes-Melati.pdf",
      dokumentasiFileUrl: "#mock-dok-04",
      nilaiKontrak: 508_500_000,
      masaMulai: daysOffset(-40),
      masaSelesai: daysOffset(0), // H-0 HARI INI
      bobotProgres: 96,
      status: "BERJALAN",
      keterangan: "Seluruh unit tiba di lokasi; tinggal kalibrasi akhir & berita acara serah terima.",
      gambar: [
        {
          id: "img-04-a",
          pekerjaanId: "pkj-04",
          fileUrl: generateSvgPlaceholder("Instalasi Alat Lab", "Kalibrasi Akhir Unit Hematologi", "#059669", 0),
          fileName: "alkes-melati.svg",
          mimeType: "image/svg+xml",
          fileSize: 340_000,
          caption: "Instalasi analyzer di ruang lab lantai 1",
          urutan: 1,
          uploadedBy: "usr-op-1",
          createdAt: isoOffset(-2),
        },
      ],
      createdBy: "usr-op-1",
      updatedBy: "usr-op-1",
      createdAt: isoOffset(-55),
      updatedAt: isoOffset(-1),
      deletedAt: null,
    },
    {
      id: "pkj-05",
      kategori: "REHAB_RENOVASI",
      nomer: "PKJ-2026-005",
      namaPekerjaan: "Pembangunan Drainase Kawasan Pasar Baru",
      instansiId: "ins-1",
      perusahaanId: "per-6",
      nomorSpk: "SPK/005/DPUPR/2026",
      rabNominal: 1_150_000_000,
      rabFileName: null,
      rabFileUrl: null,
      dokumentasiFileName: null,
      dokumentasiFileUrl: null,
      nilaiKontrak: 1_180_000_000, // Contoh nilai > RAB (adendum)
      masaMulai: daysOffset(-50),
      masaSelesai: daysOffset(35), // AMAN
      bobotProgres: 62.5,
      status: "BERJALAN",
      keterangan: "Terdapat penyesuaian nilai karena adendum penambahan box culvert sepanjang 40 meter.",
      gambar: [
        {
          id: "img-05-a",
          pekerjaanId: "pkj-05",
          fileUrl: generateSvgPlaceholder("Pemasangan Box Culvert", "Saluran Utama Timur — 62.5%", "#0284c7", 1),
          fileName: "drainase-pasar.svg",
          mimeType: "image/svg+xml",
          fileSize: 475_000,
          caption: "Pengecoran lantai kerja box culvert",
          urutan: 1,
          uploadedBy: "usr-op-2",
          createdAt: isoOffset(-5),
        },
      ],
      createdBy: "usr-op-2",
      updatedBy: "usr-op-2",
      createdAt: isoOffset(-60),
      updatedAt: isoOffset(-3),
      deletedAt: null,
    },
    {
      id: "pkj-06",
      kategori: "REHAB_RENOVASI",
      nomer: "PKJ-2026-006",
      namaPekerjaan: "Renovasi Ruang Server & Sistem Pendingin Data Center",
      instansiId: "ins-5",
      perusahaanId: "per-4",
      nomorSpk: "SPK/006/DISKOM/2026",
      rabNominal: 920_000_000,
      rabFileName: "RAB-Server-DC.pdf",
      rabFileUrl: "#mock-rab-06",
      dokumentasiFileName: "BAST-Final-DataCenter.pdf",
      dokumentasiFileUrl: "#mock-dok-06",
      nilaiKontrak: 895_000_000,
      masaMulai: daysOffset(-150),
      masaSelesai: daysOffset(-28),
      bobotProgres: 100,
      status: "SELESAI",
      keterangan: "Serah terima selesai, masa pemeliharaan berjalan 6 bulan.",
      gambar: [
        {
          id: "img-06-a",
          pekerjaanId: "pkj-06",
          fileUrl: generateSvgPlaceholder("Ruang Server Selesai", "Serah Terima 100% & Uji Beban", "#15803d", 0),
          fileName: "dc-selesai.svg",
          mimeType: "image/svg+xml",
          fileSize: 410_000,
          caption: "Rack server dan PAC cooling aktif",
          urutan: 1,
          uploadedBy: "usr-admin-1",
          createdAt: isoOffset(-29),
        },
      ],
      createdBy: "usr-admin-1",
      updatedBy: "usr-admin-1",
      createdAt: isoOffset(-160),
      updatedAt: isoOffset(-28),
      deletedAt: null,
    },
    {
      id: "pkj-07",
      kategori: "REHAB_RENOVASI",
      nomer: "PKJ-2026-007",
      namaPekerjaan: "Pemeliharaan Rutin Gedung Arsip & Keuangan",
      instansiId: "ins-4",
      perusahaanId: "per-3",
      nomorSpk: "SPK/007/BPKAD/2026",
      rabNominal: 430_000_000,
      rabFileName: "RAB-Arsip-BPKAD.xlsx",
      rabFileUrl: "#mock-rab-07",
      dokumentasiFileName: "Laporan-Akhir-Arsip.pdf",
      dokumentasiFileUrl: "#mock-dok-07",
      nilaiKontrak: 412_000_000,
      masaMulai: daysOffset(-110),
      masaSelesai: daysOffset(-18),
      bobotProgres: 100,
      status: "SELESAI",
      keterangan: "Seluruh item perbaikan atap, plafon, dan kelistrikan tuntas.",
      gambar: [],
      createdBy: "usr-op-1",
      updatedBy: "usr-admin-1",
      createdAt: isoOffset(-118),
      updatedAt: isoOffset(-18),
      deletedAt: null,
    },
    {
      id: "pkj-08",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PKJ-2026-008",
      namaPekerjaan: "Pengadaan Meubelair Sekolah Menengah Kejuruan",
      instansiId: "ins-2",
      perusahaanId: "per-3",
      nomorSpk: "SPK/008/DISDIK/2026",
      rabNominal: 760_000_000,
      rabFileName: "RAB-Meubelair-SMK.pdf",
      rabFileUrl: "#mock-rab-08",
      dokumentasiFileName: null,
      dokumentasiFileUrl: null,
      nilaiKontrak: 735_000_000,
      masaMulai: daysOffset(-30),
      masaSelesai: daysOffset(48), // AMAN
      bobotProgres: 45,
      status: "BERJALAN",
      keterangan: "Produksi 320 set meja dan kursi siswa telah selesai 45% di workshop.",
      gambar: [
        {
          id: "img-08-a",
          pekerjaanId: "pkj-08",
          fileUrl: generateSvgPlaceholder("Workshop Produksi", "Batch 1 Meja & Kursi SMK — 45%", "#b45309", 0),
          fileName: "meubelair-batch1.svg",
          mimeType: "image/svg+xml",
          fileSize: 310_000,
          caption: "Quality control rangka besi meja belajar",
          urutan: 1,
          uploadedBy: "usr-op-2",
          createdAt: isoOffset(-7),
        },
      ],
      createdBy: "usr-op-2",
      updatedBy: "usr-op-2",
      createdAt: isoOffset(-35),
      updatedAt: isoOffset(-5),
      deletedAt: null,
    },
    {
      id: "pkj-09",
      kategori: "REHAB_RENOVASI",
      nomer: "PKJ-2026-009",
      namaPekerjaan: "Pembangunan Ruang Rawat Inap Kelas III RSUD",
      instansiId: "ins-3",
      perusahaanId: "per-1",
      nomorSpk: "SPK/009/DINKES/2026",
      rabNominal: 3_200_000_000,
      rabFileName: "RAB-RSUD-Kelas3.pdf",
      rabFileUrl: "#mock-rab-09",
      dokumentasiFileName: "Laporan-Struktur-Lt2-RSUD.pdf",
      dokumentasiFileUrl: "#mock-dok-09",
      nilaiKontrak: 3_095_000_000,
      masaMulai: daysOffset(-65),
      masaSelesai: daysOffset(75), // AMAN
      bobotProgres: 54,
      status: "BERJALAN",
      keterangan: "Struktur beton lantai 2 selesai cor; persiapan pekerjaan pasangan bata & MEP.",
      gambar: [
        {
          id: "img-09-a",
          pekerjaanId: "pkj-09",
          fileUrl: generateSvgPlaceholder("Struktur Lantai 2", "Gedung Rawat Inap RSUD — 54%", "#0f766e", 1),
          fileName: "rsud-lantai2.svg",
          mimeType: "image/svg+xml",
          fileSize: 525_000,
          caption: "Bekisting dan pengecoran pelat lantai 2",
          urutan: 1,
          uploadedBy: "usr-op-1",
          createdAt: isoOffset(-4),
        },
      ],
      createdBy: "usr-op-1",
      updatedBy: "usr-op-1",
      createdAt: isoOffset(-72),
      updatedAt: isoOffset(-4),
      deletedAt: null,
    },
    {
      id: "pkj-10",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PKJ-2026-010",
      namaPekerjaan: "Implementasi Sistem E-Arsip Digital BPKAD",
      instansiId: "ins-4",
      perusahaanId: "per-4",
      nomorSpk: "SPK/010/BPKAD/2026",
      rabNominal: 390_000_000,
      rabFileName: "RAB-EArsip.pdf",
      rabFileUrl: "#mock-rab-10",
      dokumentasiFileName: null,
      dokumentasiFileUrl: null,
      nilaiKontrak: 375_000_000,
      masaMulai: daysOffset(-55),
      masaSelesai: daysOffset(6), // H-7 MENDEKATI
      bobotProgres: 79,
      status: "BERJALAN",
      keterangan: "Migrasi dokumen historis 2023–2025 masih berlangsung 79%.",
      gambar: [],
      createdBy: "usr-op-2",
      updatedBy: "usr-op-2",
      createdAt: isoOffset(-60),
      updatedAt: isoOffset(-3),
      deletedAt: null,
    },
    {
      id: "pkj-11",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PKJ-2026-011",
      namaPekerjaan: "Pemasangan PJU Tenaga Surya Koridor Selatan",
      instansiId: "ins-1",
      perusahaanId: "per-6",
      nomorSpk: null,
      rabNominal: 610_000_000,
      rabFileName: null,
      rabFileUrl: null,
      dokumentasiFileName: null,
      dokumentasiFileUrl: null,
      nilaiKontrak: 590_000_000,
      masaMulai: daysOffset(10),
      masaSelesai: daysOffset(90),
      bobotProgres: 0,
      status: "DRAFT",
      keterangan: "Menunggu penerbitan Surat Perintah Mulai Kerja (SPMK).",
      gambar: [],
      createdBy: "usr-op-1",
      updatedBy: "usr-op-1",
      createdAt: isoOffset(-10),
      updatedAt: isoOffset(-10),
      deletedAt: null,
    },
    {
      id: "pkj-12",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PKJ-2026-012",
      namaPekerjaan: "Pengadaan Server Backup Multi-Lokasi",
      instansiId: "ins-5",
      perusahaanId: "per-4",
      nomorSpk: "SPK/012/DISKOM/2026",
      rabNominal: 480_000_000,
      rabFileName: "RAB-Backup.pdf",
      rabFileUrl: "#mock-rab-12",
      dokumentasiFileName: null,
      dokumentasiFileUrl: null,
      nilaiKontrak: 460_000_000,
      masaMulai: daysOffset(-85),
      masaSelesai: daysOffset(-12), // OVERDUE
      bobotProgres: 68,
      status: "TERKENDALA",
      keterangan: "Menunggu proses impor perangkat storage array dari distributor utama.",
      gambar: [],
      createdBy: "usr-op-2",
      updatedBy: "usr-op-2",
      createdAt: isoOffset(-92),
      updatedAt: isoOffset(-5),
      deletedAt: null,
    },
    {
      id: "pkj-13",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PKJ-2026-013",
      namaPekerjaan: "Audit Sistem Keamanan Informasi Triwulan II",
      instansiId: "ins-5",
      perusahaanId: "per-4",
      nomorSpk: "SPK/013/DISKOM/2026",
      rabNominal: 215_000_000,
      rabFileName: null,
      rabFileUrl: null,
      dokumentasiFileName: "Laporan-Audit-Keamanan-TW2.pdf",
      dokumentasiFileUrl: "#mock-dok-13",
      nilaiKontrak: 210_000_000,
      masaMulai: daysOffset(-200),
      masaSelesai: daysOffset(-130),
      bobotProgres: 100,
      status: "SELESAI",
      keterangan: "Laporan pentest dan rekomendasi perbaikan telah diterima.",
      gambar: [],
      createdBy: "usr-admin-1",
      updatedBy: "usr-admin-1",
      createdAt: isoOffset(-205),
      updatedAt: isoOffset(-130),
      deletedAt: null,
    },
    {
      id: "pkj-14",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PKJ-2026-014",
      namaPekerjaan: "Pengadaan Genset Cadangan Kantor Lama",
      instansiId: "ins-4",
      perusahaanId: "per-5",
      nomorSpk: null,
      rabNominal: 310_000_000,
      rabFileName: null,
      rabFileUrl: null,
      dokumentasiFileName: null,
      dokumentasiFileUrl: null,
      nilaiKontrak: 0,
      masaMulai: daysOffset(-140),
      masaSelesai: daysOffset(-80),
      bobotProgres: 0,
      status: "DIBATALKAN",
      keterangan: "Dibatalkan karena rencana relokasi gedung kantor ke kawasan terpadu.",
      gambar: [],
      createdBy: "usr-admin-1",
      updatedBy: "usr-admin-1",
      createdAt: isoOffset(-145),
      updatedAt: isoOffset(-100),
      deletedAt: null,
    },
  ];

  const riwayat: PekerjaanRiwayat[] = [
    {
      id: "riw-1",
      pekerjaanId: "pkj-01",
      bobotLama: 60,
      bobotBaru: 75,
      statusLama: "BERJALAN",
      statusBaru: "BERJALAN",
      catatan: "Pekerjaan struktur kolom dan balok lantai 1 selesai.",
      changedBy: "usr-op-1",
      createdAt: isoOffset(-25, 11),
    },
    {
      id: "riw-2",
      pekerjaanId: "pkj-01",
      bobotLama: 75,
      bobotBaru: 84,
      statusLama: "BERJALAN",
      statusBaru: "TERKENDALA",
      catatan: "Pengiriman material atap terlambat; status diubah menjadi Terkendala.",
      changedBy: "usr-op-1",
      createdAt: isoOffset(-2, 15),
    },
    {
      id: "riw-3",
      pekerjaanId: "pkj-02",
      bobotLama: 78,
      bobotBaru: 91.5,
      statusLama: "BERJALAN",
      statusBaru: "BERJALAN",
      catatan: "Pengaspalan tahap 2 selesai hingga KM 4.2.",
      changedBy: "usr-admin-1",
      createdAt: isoOffset(-1, 16),
    },
    {
      id: "riw-4",
      pekerjaanId: "pkj-03",
      bobotLama: 70,
      bobotBaru: 88,
      statusLama: "BERJALAN",
      statusBaru: "BERJALAN",
      catatan: "Modul integrasi API selesai diuji internal, lanjut UAT.",
      changedBy: "usr-op-2",
      createdAt: isoOffset(-2, 13),
    },
    {
      id: "riw-5",
      pekerjaanId: "pkj-04",
      bobotLama: 80,
      bobotBaru: 96,
      statusLama: "BERJALAN",
      statusBaru: "BERJALAN",
      catatan: "Unit hematologi tiba & terpasang; jadwal kalibrasi besok pagi.",
      changedBy: "usr-op-1",
      createdAt: isoOffset(-1, 10),
    },
    {
      id: "riw-6",
      pekerjaanId: "pkj-06",
      bobotLama: 92,
      bobotBaru: 100,
      statusLama: "BERJALAN",
      statusBaru: "SELESAI",
      catatan: "Berita acara serah terima pekerjaan ditandatangani.",
      changedBy: "usr-admin-1",
      createdAt: isoOffset(-28, 14),
    },
  ];

  const pengaturan = {
    thresholdPeringatan: 7,
    thresholdKritis: 3,
    highlightBarisKritis: true,
    kopNamaInstansi: "CAHAYA ABADI NASIONAL",
    kopSubjudul: "Laporan Rekapitulasi Pencatatan & Bobot Progres Pekerjaan",
    kopAlamat: "Jl. Merdeka Barat No. 10, Kompleks Perkantoran Terpadu",
    kopKota: "Jakarta",
    kopNamaPejabat: "Drs. Budi Santoso, M.Si.",
    kopJabatanPejabat: "Kepala Bidang Monitoring & Evaluasi",
    kopNipPejabat: "19780412 200501 1 008",
    prefixNomorOtomatis: "PKJ-2026-",
    prefixNomorPbj: "PBJ-2026-",
    prefixNomorRehab: "RHN-2026-",
  };

  const notifikasi = buildNotifikasiFromPekerjaan(pekerjaan, pengaturan);

  const instansiById = new Map(instansi.map((i) => [i.id, i.nama]));
  const perusahaanById = new Map(perusahaan.map((p) => [p.id, p.nama]));
  const diffLookups = {
    instansiName: (id: string) => instansiById.get(id) ?? id,
    perusahaanName: (id: string) => perusahaanById.get(id) ?? id,
  };

  const pkj01 = pekerjaan.find((p) => p.id === "pkj-01")!;
  const pkj02 = pekerjaan.find((p) => p.id === "pkj-02")!;
  const pkj03 = pekerjaan.find((p) => p.id === "pkj-03")!;
  const pkj04 = pekerjaan.find((p) => p.id === "pkj-04")!;

  const pkj01Sebelum = pekerjaanToInput(pkj01);
  const pkj01Usulan = {
    ...pkj01Sebelum,
    bobotProgres: 92,
    status: "BERJALAN" as const,
    masaSelesai: daysOffset(10),
    keterangan:
      "Rangka atap sudah tiba di lokasi; adendum perpanjangan waktu 15 hari disetujui konsultan pengawas.",
    gambar: [
      ...pkj01Sebelum.gambar,
      {
        id: "img-01-c",
        fileUrl: generateSvgPlaceholder(
          "Dokumentasi Lapangan 3",
          "Rangka Atap Terpasang — 92%",
          "#15803d",
          1
        ),
        fileName: "progres-atap-92-sdn01.svg",
        mimeType: "image/svg+xml",
        fileSize: 395_000,
        caption: "Pemasangan rangka atap dan penutup genteng metal 92%",
        urutan: 3,
        uploadedBy: "usr-op-1",
        createdAt: isoOffset(0, 10),
      },
    ],
  };
  const pkj01Diff = diffPekerjaan(pkj01Sebelum, pkj01Usulan, diffLookups);

  const pkj02Usulan = pekerjaanToInput(pkj02);
  const pkj02Sebelum = {
    ...pkj02Usulan,
    bobotProgres: 86,
    nilaiKontrak: 2_380_000_000,
    keterangan: "Pengaspalan tahap 1 selesai; persiapan hamparan segmen akhir.",
  };
  const pkj02Diff = diffPekerjaan(pkj02Sebelum, pkj02Usulan, diffLookups);

  const pkj04Sebelum = pekerjaanToInput(pkj04);
  const pkj04Usulan = {
    ...pkj04Sebelum,
    bobotProgres: 100,
    status: "SELESAI" as const,
    keterangan:
      "Seluruh unit alat laboratorium telah terpasang dan siap serah terima.",
  };
  const pkj04Diff = diffPekerjaan(pkj04Sebelum, pkj04Usulan, diffLookups);

  const pengajuan: PengajuanPerubahan[] = [
    {
      id: "pgj-01",
      pekerjaanId: pkj01.id,
      tipe: "UBAH",
      status: "MENUNGGU",
      diajukanOleh: "usr-op-1",
      alasanPengajuan:
        "Update progres lapangan menjadi 92%, status kembali Berjalan, tambah foto terbaru, dan ajukan adendum perpanjangan masa selesai.",
      dataSebelum: pkj01Sebelum,
      dataUsulan: pkj01Usulan,
      daftarPerubahan: pkj01Diff.fields,
      baseUpdatedAt: pkj01.updatedAt,
      ditinjauOleh: null,
      catatanAdmin: "",
      ditinjauAt: null,
      createdAt: isoOffset(-1, 14),
      updatedAt: isoOffset(-1, 14),
    },
    {
      id: "pgj-02",
      pekerjaanId: pkj03.id,
      tipe: "HAPUS",
      status: "MENUNGGU",
      diajukanOleh: "usr-op-2",
      alasanPengajuan:
        "Duplikasi pencatatan paket pengembangan portal; data aktif mengikuti nomor kontrak yang terbaru.",
      dataSebelum: pekerjaanToInput(pkj03),
      dataUsulan: null,
      daftarPerubahan: [],
      baseUpdatedAt: pkj03.updatedAt,
      ditinjauOleh: null,
      catatanAdmin: "",
      ditinjauAt: null,
      createdAt: isoOffset(0, 8),
      updatedAt: isoOffset(0, 8),
    },
    {
      id: "pgj-03",
      pekerjaanId: pkj02.id,
      tipe: "UBAH",
      status: "DISETUJUI",
      diajukanOleh: "usr-op-1",
      alasanPengajuan:
        "Penyesuaian nilai addendum kontrak dan pembaruan bobot progres pasca hamparan hotmix KM 4.2.",
      dataSebelum: pkj02Sebelum,
      dataUsulan: pkj02Usulan,
      daftarPerubahan: pkj02Diff.fields,
      baseUpdatedAt: pkj02.updatedAt,
      ditinjauOleh: "usr-admin-1",
      catatanAdmin: "Disetujui sesuai laporan uji kepadatan hotmix.",
      ditinjauAt: isoOffset(-1, 17),
      createdAt: isoOffset(-2, 11),
      updatedAt: isoOffset(-1, 17),
    },
    {
      id: "pgj-04",
      pekerjaanId: pkj04.id,
      tipe: "UBAH",
      status: "DITOLAK",
      diajukanOleh: "usr-op-1",
      alasanPengajuan:
        "Unit hematologi sudah terpasang seluruhnya, mohon status diubah menjadi Selesai.",
      dataSebelum: pkj04Sebelum,
      dataUsulan: pkj04Usulan,
      daftarPerubahan: pkj04Diff.fields,
      baseUpdatedAt: pkj04.updatedAt,
      ditinjauOleh: "usr-admin-1",
      catatanAdmin:
        "Lampirkan terlebih dahulu berita acara hasil kalibrasi akhir sebelum status diubah menjadi Selesai.",
      ditinjauAt: isoOffset(-1, 11),
      createdAt: isoOffset(-1, 9),
      updatedAt: isoOffset(-1, 11),
    },
  ];

  return {
    users,
    instansi,
    perusahaan,
    pekerjaan,
    riwayat,
    notifikasi,
    pengajuan,
    pengaturan,
  };
}
