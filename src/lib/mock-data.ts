import { addDays, subDays } from "date-fns";
import type {
  DemoDatabase,
  NotifikasiMasa,
  Pekerjaan,
  PekerjaanDokumentasi,
  PekerjaanGambar,
  PekerjaanKategori,
  PekerjaanRiwayat,
  PekerjaanStatus,
  PengajuanPerubahan,
} from "@/types/domain";
import { computeDeadlineInfo, isNotifLevel, toISODate } from "@/lib/deadline";
import { diffPekerjaan, pekerjaanToInput } from "@/lib/diff-pekerjaan";
import { generateSvgPlaceholder } from "@/lib/format";

function daysOffset(offset: number): string {
  const base = new Date();
  return toISODate(
    offset >= 0 ? addDays(base, offset) : subDays(base, Math.abs(offset))
  );
}

function isoOffset(offset: number, hour = 9): string {
  const base = new Date();
  const d =
    offset >= 0 ? addDays(base, offset) : subDays(base, Math.abs(offset));
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
}

function makeGambar(
  pekerjaanId: string,
  specs: Array<{
    suffix: string;
    title: string;
    subtitle: string;
    color: string;
    fileName: string;
    caption: string;
    uploadedBy: string;
    dayOffset: number;
  }>
): PekerjaanGambar[] {
  return specs.map((spec, idx) => ({
    id: `img-${pekerjaanId}-${spec.suffix}`,
    pekerjaanId,
    fileUrl: generateSvgPlaceholder(
      spec.title,
      spec.subtitle,
      spec.color,
      idx
    ),
    fileName: spec.fileName,
    mimeType: "image/svg+xml",
    fileSize: 320_000 + idx * 45_000,
    caption: spec.caption,
    urutan: idx + 1,
    uploadedBy: spec.uploadedBy,
    createdAt: isoOffset(spec.dayOffset, 10 + idx),
  }));
}

function makeDokumentasi(
  pekerjaanId: string,
  files: Array<{
    suffix: string;
    fileName: string;
    fileUrl: string;
    uploadedBy: string;
    dayOffset: number;
    fileSize?: number;
  }>
): PekerjaanDokumentasi[] {
  return files.map((file, idx) => ({
    id: `dok-${pekerjaanId}-${file.suffix}`,
    pekerjaanId,
    fileUrl: file.fileUrl,
    fileName: file.fileName,
    mimeType: "application/pdf",
    fileSize: file.fileSize ?? 480_000 + idx * 120_000,
    urutan: idx + 1,
    uploadedBy: file.uploadedBy,
    createdAt: isoOffset(file.dayOffset, 13 + idx),
  }));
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

type JobSeedSpec = {
  id: string;
  kategori: PekerjaanKategori;
  nomer: string;
  namaPekerjaan: string;
  instansiId: string;
  perusahaanId: string;
  nomorSpk?: string | null;
  rabNominal: number;
  rabFile?: string | null;
  jaminanPelaksanaanFile?: string | null;
  jaminanPemeliharaanFile?: string | null;
  bpjsFile?: string | null;
  noSpm?: string | null;
  noSp2d?: string | null;
  bpjsKetenagakerjaanFile?: string | null;
  dokFiles?: string[];
  nilaiKontrak: number;
  masaMulai: string;
  masaSelesai: string;
  bobotProgres: number;
  status: PekerjaanStatus;
  keterangan: string;
  createdBy: string;
  updatedBy?: string;
  createdOffset?: number;
  updatedOffset: number;
  gambarSpecs?: Array<{
    title: string;
    subtitle: string;
    color: string;
    caption: string;
  }>;
};

function buildPekerjaan(spec: JobSeedSpec): Pekerjaan {
  const dokFiles = spec.dokFiles ?? [];
  const slug = spec.id;
  const dokItems = makeDokumentasi(
    slug,
    dokFiles.map((fileName, idx) => ({
      suffix: `${idx + 1}`,
      fileName,
      fileUrl: `#mock-dok-${slug}-${idx + 1}`,
      uploadedBy: spec.createdBy,
      dayOffset: Math.min(0, spec.updatedOffset - (dokFiles.length - 1 - idx)),
    }))
  );
  const firstDok = dokItems[0];

  const gambarItems = makeGambar(
    slug,
    (spec.gambarSpecs ?? []).map((g, idx) => ({
      suffix: `${idx + 1}`,
      title: g.title,
      subtitle: g.subtitle,
      color: g.color,
      fileName: `foto-${slug}-${idx + 1}.svg`,
      caption: g.caption,
      uploadedBy: spec.createdBy,
      dayOffset: Math.min(0, spec.updatedOffset - idx),
    }))
  );

  return {
    id: spec.id,
    kategori: spec.kategori,
    nomer: spec.nomer,
    namaPekerjaan: spec.namaPekerjaan,
    instansiId: spec.instansiId,
    perusahaanId: spec.perusahaanId,
    nomorSpk: spec.nomorSpk ?? null,
    jaminanPelaksanaan: null,
    jaminanPelaksanaanFileName: spec.jaminanPelaksanaanFile ?? null,
    jaminanPelaksanaanFileUrl: spec.jaminanPelaksanaanFile
      ? `#mock-jp-${slug}`
      : null,
    jaminanPemeliharaan: null,
    jaminanPemeliharaanFileName: spec.jaminanPemeliharaanFile ?? null,
    jaminanPemeliharaanFileUrl: spec.jaminanPemeliharaanFile
      ? `#mock-jpem-${slug}`
      : null,
    bpjs: null,
    bpjsFileName: spec.bpjsFile ?? null,
    bpjsFileUrl: spec.bpjsFile ? `#mock-bpjs-${slug}` : null,
    noSpm: spec.noSpm ?? null,
    noSp2d: spec.noSp2d ?? null,
    bpjsKetenagakerjaan: null,
    bpjsKetenagakerjaanFileName: spec.bpjsKetenagakerjaanFile ?? null,
    bpjsKetenagakerjaanFileUrl: spec.bpjsKetenagakerjaanFile
      ? `#mock-bpjstk-${slug}`
      : null,
    rabNominal: spec.rabNominal,
    rabFileName: spec.rabFile ?? null,
    rabFileUrl: spec.rabFile ? `#mock-rab-${slug}` : null,
    dokumentasiFileName: firstDok?.fileName ?? null,
    dokumentasiFileUrl: firstDok?.fileUrl ?? null,
    nilaiKontrak: spec.nilaiKontrak,
    masaMulai: spec.masaMulai,
    masaSelesai: spec.masaSelesai,
    bobotProgres: spec.bobotProgres,
    status: spec.status,
    keterangan: spec.keterangan,
    gambar: gambarItems,
    dokumentasi: dokItems,
    createdBy: spec.createdBy,
    updatedBy: spec.updatedBy ?? spec.createdBy,
    createdAt: isoOffset(spec.createdOffset ?? spec.updatedOffset - 45, 9),
    updatedAt: isoOffset(spec.updatedOffset, 15),
    deletedAt: null,
  };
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
    {
      id: "usr-obs-1",
      name: "Observer Monitoring",
      email: "observer@sipekerja.go.id",
      role: "observer" as const,
      banned: false,
      createdAt: isoOffset(-60, 11),
    },
  ];

  const instansi = [
    {
      id: "ins-1",
      nama: "Dinas Pekerjaan Umum & Tata Ruang",
      kode: "DPUTR",
      createdAt: isoOffset(-220),
    },
    {
      id: "ins-2",
      nama: "Dinas Pendidikan & Kebudayaan",
      kode: "DISDIK",
      createdAt: isoOffset(-220),
    },
    {
      id: "ins-3",
      nama: "Dinas Kesehatan Daerah",
      kode: "DINKES",
      createdAt: isoOffset(-215),
    },
    {
      id: "ins-4",
      nama: "Badan Pengelolaan Keuangan & Aset",
      kode: "BPKAD",
      createdAt: isoOffset(-210),
    },
    {
      id: "ins-5",
      nama: "Dinas Komunikasi & Informatika",
      kode: "DISKOMINFO",
      createdAt: isoOffset(-205),
    },
    {
      id: "ins-6",
      nama: "Dinas Perhubungan & Lingkungan Hidup",
      kode: "DISHUB",
      createdAt: isoOffset(-200),
    },
  ];

  const perusahaan = [
    {
      id: "per-1",
      nama: "PT Karya Nusantara Konstruksi",
      kontak: "021-78891234",
      alamat: "Jl. Gatot Subroto No. 45, Jakarta Selatan",
      createdAt: isoOffset(-210),
    },
    {
      id: "per-2",
      nama: "CV Mitra Bangun Persada",
      kontak: "022-4231098",
      alamat: "Jl. Asia Afrika No. 112, Bandung",
      createdAt: isoOffset(-205),
    },
    {
      id: "per-3",
      nama: "PT Sinar Graha Mandiri",
      kontak: "024-3548871",
      alamat: "Jl. Pemuda No. 88, Semarang",
      createdAt: isoOffset(-200),
    },
    {
      id: "per-4",
      nama: "PT Tekno Solusi Digital",
      kontak: "021-52904411",
      alamat: "Jl. HR Rasuna Said Kav. 12, Jakarta",
      createdAt: isoOffset(-195),
    },
    {
      id: "per-5",
      nama: "CV Cipta Sarana Sejahtera",
      kontak: "031-5342210",
      alamat: "Jl. Basuki Rahmat No. 70, Surabaya",
      createdAt: isoOffset(-190),
    },
    {
      id: "per-6",
      nama: "PT Artha Jaya Infrastruktur",
      kontak: "0274-512344",
      alamat: "Jl. Malioboro No. 54, Yogyakarta",
      createdAt: isoOffset(-185),
    },
    {
      id: "per-7",
      nama: "PT Bintang Medika Pratama",
      kontak: "021-65301189",
      alamat: "Jl. Boulevard Barat Kelapa Gading No. 19, Jakarta Utara",
      createdAt: isoOffset(-180),
    },
    {
      id: "per-8",
      nama: "CV Nusantara Elektro Mandiri",
      kontak: "031-8432990",
      alamat: "Jl. Ahmad Yani No. 142, Surabaya",
      createdAt: isoOffset(-175),
    },
  ];

  // 25 data pekerjaan dengan beragam kondisi:
  // - Kategori: 13 Pengadaan Barang & Jasa, 12 Rehab & Renovasi
  // - Status: 10 BERJALAN, 5 SELESAI, 4 TERKENDALA, 3 DRAFT, 3 DIBATALKAN
  // - Tahun: 4 paket 2025, 21 paket 2026
  // - Tenggat: OVERDUE, H0, H3, H7, AMAN, SELESAI, DIBATALKAN
  // - Nominal: hemat, pas (= RAB), melebihi RAB, dan nilai 0
  // - Dokumen: lengkap 100%, sebagian, dan kosong + multi-gambar + multi-dokumentasi
  const jobSpecs: JobSeedSpec[] = [
    // 1. TERKENDALA + OVERDUE (-7 hr) + nama panjang + 3 foto + Dok (2)
    {
      id: "pkj-01",
      kategori: "REHAB_RENOVASI",
      nomer: "RHN-2026-001",
      namaPekerjaan:
        "Rehabilitasi Gedung Utama, Ruang Kelas Baru, dan Sarana Sanitasi Terpadu SDN 01 Harapan",
      instansiId: "ins-2",
      perusahaanId: "per-2",
      nomorSpk: "SPK/001/DISDIK/2026",
      rabNominal: 950_000_000,
      rabFile: "RAB-Rehab-SDN01-Harapan.pdf",
      jaminanPelaksanaanFile: "Jaminan-Pelaksanaan-SDN01.pdf",
      bpjsFile: "BPJS-Kesehatan-SDN01.pdf",
      dokFiles: [
        "Berita-Acara-Progress-Minggu-12.pdf",
        "Laporan-Pengawasan-Struktur-SDN01.pdf",
      ],
      nilaiKontrak: 912_500_000,
      masaMulai: "2026-04-06",
      masaSelesai: daysOffset(-7),
      bobotProgres: 82,
      status: "TERKENDALA",
      keterangan:
        "Keterlambatan pengiriman rangka atap baja ringan dari supplier akibat gangguan distribusi antarpulau. Telah dijadwalkan kerja lembur dua shift untuk pengejaran deviasi minggu berjalan.",
      createdBy: "usr-op-1",
      updatedOffset: -1,
      gambarSpecs: [
        {
          title: "Struktur Atap Barat",
          subtitle: "Pemasangan Rangka Baja Ringan — 82%",
          color: "#1d4ed8",
          caption: "Tahap pemasangan rangka atap sisi barat",
        },
        {
          title: "Interior Ruang Kelas",
          subtitle: "Pengecatan & Plafon Gypsum",
          color: "#0f766e",
          caption: "Pengecatan dinding interior lantai 1",
        },
        {
          title: "Area Sanitasi",
          subtitle: "Instalasi Pipa Air Bersih",
          color: "#0369a1",
          caption: "Pemasangan sanitasi dan saluran pembuangan",
        },
      ],
    },
    // 2. BERJALAN + H3 (+2 hr) + hampir lengkap (tanpa Jaminan Pem. & SP2D)
    {
      id: "pkj-02",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2026-002",
      namaPekerjaan: "Pengadaan Perangkat Jaringan Fiber Optic & Core Switch",
      instansiId: "ins-5",
      perusahaanId: "per-4",
      nomorSpk: "SPK/002/DISKOMINFO/2026",
      rabNominal: 1_850_000_000,
      rabFile: "RAB-Fiber-CoreSwitch-2026.pdf",
      jaminanPelaksanaanFile: "JP-CoreSwitch-2026.pdf",
      bpjsFile: "BPJS-CoreSwitch-2026.pdf",
      noSpm: "SPM-014/KOMINFO/2026",
      bpjsKetenagakerjaanFile: "BPJS-TK-CoreSwitch-2026.pdf",
      dokFiles: ["BA-Uji-Koneksi-FO.pdf"],
      nilaiKontrak: 1_790_000_000,
      masaMulai: "2026-06-15",
      masaSelesai: daysOffset(2),
      bobotProgres: 91.5,
      status: "BERJALAN",
      keterangan:
        "Instalasi core switch di rack utama selesai; tinggal pengujian failover jalur backup.",
      createdBy: "usr-op-1",
      updatedOffset: -1,
      gambarSpecs: [
        {
          title: "Rack Server Utama",
          subtitle: "Core Switch 100G Terpasang",
          color: "#1e40af",
          caption: "Pemasangan modul SFP+ pada rak core",
        },
        {
          title: "Terminasi ODF",
          subtitle: "Pengukuran OTDR Jalur Utara",
          color: "#4338ca",
          caption: "Pengujian redaman kabel fiber optic",
        },
      ],
    },
    // 3. BERJALAN + H0 (jatuh tempo HARI INI)
    {
      id: "pkj-03",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2026-003",
      namaPekerjaan: "Pengembangan Portal Layanan Satu Data Daerah",
      instansiId: "ins-5",
      perusahaanId: "per-4",
      nomorSpk: "SPK/003/DISKOMINFO/2026",
      rabNominal: 680_000_000,
      rabFile: "RAB-Satu-Data-2026.pdf",
      jaminanPelaksanaanFile: "JP-Satu-Data-2026.pdf",
      bpjsFile: "BPJS-Satu-Data-2026.pdf",
      noSpm: "SPM-022/KOMINFO/2026",
      nilaiKontrak: 645_000_000,
      masaMulai: "2026-08-03",
      masaSelesai: daysOffset(0),
      bobotProgres: 88,
      status: "BERJALAN",
      keterangan:
        "Jatuh tempo hari ini. Modul integrasi API sudah masuk tahap UAT akhir bersama 5 OPD.",
      createdBy: "usr-op-2",
      updatedOffset: 0,
      gambarSpecs: [
        {
          title: "Dashboard Satu Data",
          subtitle: "UAT Modul Integrasi API — 88%",
          color: "#4f46e5",
          caption: "Sesi uji coba integrasi bersama tim teknis",
        },
      ],
    },
    // 4. BERJALAN + H7 (+5 hr) + lengkap kecuali Jaminan Pemeliharaan + Dok (2)
    {
      id: "pkj-04",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2026-004",
      namaPekerjaan: "Pengadaan Alat Laboratorium Hematologi Puskesmas Melati",
      instansiId: "ins-3",
      perusahaanId: "per-7",
      nomorSpk: "SPK/004/DINKES/2026",
      rabNominal: 1_240_000_000,
      rabFile: "RAB-Alat-Lab-Melati.pdf",
      jaminanPelaksanaanFile: "JP-Alat-Lab-Melati.pdf",
      bpjsFile: "BPJS-Alat-Lab-Melati.pdf",
      noSpm: "SPM-031/DINKES/2026",
      noSp2d: "SP2D-019/DINKES/2026",
      bpjsKetenagakerjaanFile: "BPJS-TK-Alat-Lab-Melati.pdf",
      dokFiles: [
        "BA-Pengiriman-Alat-Lab.pdf",
        "Sertifikat-Kalibrasi-Hematologi.pdf",
      ],
      nilaiKontrak: 1_195_000_000,
      masaMulai: "2026-07-10",
      masaSelesai: daysOffset(5),
      bobotProgres: 94,
      status: "BERJALAN",
      keterangan:
        "Seluruh unit alat telah tiba dan dikalibrasi; menunggu pelatihan staf analis.",
      createdBy: "usr-op-1",
      updatedOffset: -1,
      gambarSpecs: [
        {
          title: "Unit Hematologi",
          subtitle: "Kalibrasi Akhir Selesai",
          color: "#059669",
          caption: "Pemasangan analyzer otomatis ruang lab",
        },
        {
          title: "Uji Fungsi",
          subtitle: "Checklist Teknis 94%",
          color: "#0d9488",
          caption: "Pemeriksaan kelistrikan dan UPS cadangan",
        },
      ],
    },
    // 5. BERJALAN + AMAN + MELEBIHI RAB (defisit merah) + nama panjang
    {
      id: "pkj-05",
      kategori: "REHAB_RENOVASI",
      nomer: "RHN-2026-005",
      namaPekerjaan:
        "Pembangunan Drainase Terpadu, Box Culvert, dan Normalisasi Saluran Kawasan Pasar Baru",
      instansiId: "ins-1",
      perusahaanId: "per-6",
      nomorSpk: "SPK/005/DPUTR/2026",
      rabNominal: 1_150_000_000,
      jaminanPelaksanaanFile: "JP-Drainase-PasarBaru.pdf",
      bpjsFile: "BPJS-Drainase-PasarBaru.pdf",
      bpjsKetenagakerjaanFile: "BPJS-TK-Drainase-PasarBaru.pdf",
      nilaiKontrak: 1_230_000_000,
      masaMulai: "2026-09-01",
      masaSelesai: daysOffset(42),
      bobotProgres: 62.5,
      status: "BERJALAN",
      keterangan:
        "Penyesuaian addendum pekerjaan galian tanah lunak mengakibatkan nilai kontrak melampaui pagu RAB awal sebesar Rp 80 juta.",
      createdBy: "usr-admin-1",
      updatedOffset: -2,
      gambarSpecs: [
        {
          title: "Box Culvert Utama",
          subtitle: "Segmen Timur — 62.5%",
          color: "#0284c7",
          caption: "Pemasangan precast box culvert ukuran 120x120",
        },
        {
          title: "Normalisasi Saluran",
          subtitle: "Penggalian Sedimen Pasar",
          color: "#0369a1",
          caption: "Pembuatan tanggul penahan sementara",
        },
      ],
    },
    // 6. SELESAI + 100% LENGKAP semua dokumen + 4 foto + Dok (3)
    {
      id: "pkj-06",
      kategori: "REHAB_RENOVASI",
      nomer: "RHN-2026-006",
      namaPekerjaan: "Renovasi Ruang Server & Sistem Pendingin Presisi Data Center",
      instansiId: "ins-5",
      perusahaanId: "per-4",
      nomorSpk: "SPK/006/DISKOMINFO/2026",
      rabNominal: 920_000_000,
      rabFile: "RAB-DataCenter-2026.pdf",
      jaminanPelaksanaanFile: "JP-DataCenter-2026.pdf",
      jaminanPemeliharaanFile: "JPem-DataCenter-2026.pdf",
      bpjsFile: "BPJS-DataCenter-2026.pdf",
      noSpm: "SPM-044/KOMINFO/2026",
      noSp2d: "SP2D-038/KOMINFO/2026",
      bpjsKetenagakerjaanFile: "BPJS-TK-DataCenter-2026.pdf",
      dokFiles: [
        "BAST-Pertama-DataCenter.pdf",
        "Manual-Operasional-PAC.pdf",
        "Laporan-Uji-Beban-Thermal.pdf",
      ],
      nilaiKontrak: 895_000_000,
      masaMulai: "2026-02-01",
      masaSelesai: "2026-06-30",
      bobotProgres: 100,
      status: "SELESAI",
      keterangan:
        "Seluruh pekerjaan selesai 100%, telah dilakukan uji beban thermal selama 72 jam dan serah terima lengkap.",
      createdBy: "usr-admin-1",
      updatedOffset: -18,
      gambarSpecs: [
        {
          title: "Ruang Server Akhir",
          subtitle: "Raised Floor & Containment",
          color: "#15803d",
          caption: "Kondisi ruang server pasca serah terima",
        },
        {
          title: "Unit PAC Redundan",
          subtitle: "Suhu Stabil 19°C",
          color: "#047857",
          caption: "Dua unit precision air conditioner aktif",
        },
        {
          title: "Panel Kelistrikan",
          subtitle: "ATS & Surge Arrester",
          color: "#065f46",
          caption: "Panel distribusi daya utama terlabel rapi",
        },
        {
          title: "Fire Suppression",
          subtitle: "Sensor Asap & Gas FM200",
          color: "#166534",
          caption: "Pengujian panel deteksi kebakaran otomatis",
        },
      ],
    },
    // 7. SELESAI + 100% LENGKAP + nilai PAS (= RAB)
    {
      id: "pkj-07",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2026-007",
      namaPekerjaan: "Pengadaan Sistem CCTV Lalu Lintas & Traffic Controller",
      instansiId: "ins-6",
      perusahaanId: "per-8",
      nomorSpk: "SPK/007/DISHUB/2026",
      rabNominal: 1_500_000_000,
      rabFile: "RAB-CCTV-ATCS-2026.pdf",
      jaminanPelaksanaanFile: "JP-CCTV-ATCS-2026.pdf",
      jaminanPemeliharaanFile: "JPem-CCTV-ATCS-2026.pdf",
      bpjsFile: "BPJS-CCTV-ATCS-2026.pdf",
      noSpm: "SPM-009/DISHUB/2026",
      noSp2d: "SP2D-008/DISHUB/2026",
      bpjsKetenagakerjaanFile: "BPJS-TK-CCTV-ATCS-2026.pdf",
      dokFiles: ["BAST-ATCS-2026.pdf", "Peta-Titik-Kamera-ATCS.pdf"],
      nilaiKontrak: 1_500_000_000,
      masaMulai: "2026-01-15",
      masaSelesai: "2026-05-20",
      bobotProgres: 100,
      status: "SELESAI",
      keterangan:
        "24 titik kamera PTZ dan traffic controller terpasang sesuai kontrak (nilai kontrak tepat sama dengan RAB).",
      createdBy: "usr-op-2",
      updatedOffset: -25,
      gambarSpecs: [
        {
          title: "Kamera Persimpangan",
          subtitle: "Titik Simpang Lima",
          color: "#0f766e",
          caption: "Kamera PTZ 4K terpasang di tiang gantry",
        },
        {
          title: "Control Room ATCS",
          subtitle: "Video Wall Monitoring",
          color: "#115e59",
          caption: "Integrasi feed seluruh persimpangan utama",
        },
      ],
    },
    // 8. SELESAI + lengkap kecuali BPJS TK
    {
      id: "pkj-08",
      kategori: "REHAB_RENOVASI",
      nomer: "RHN-2026-008",
      namaPekerjaan: "Pemeliharaan Rutin Gedung Arsip & Keuangan BPKAD",
      instansiId: "ins-4",
      perusahaanId: "per-3",
      nomorSpk: "SPK/008/BPKAD/2026",
      rabNominal: 430_000_000,
      rabFile: "RAB-Pemeliharaan-BPKAD.pdf",
      jaminanPelaksanaanFile: "JP-BPKAD-2026.pdf",
      jaminanPemeliharaanFile: "JPem-BPKAD-2026.pdf",
      bpjsFile: "BPJS-BPKAD-2026.pdf",
      noSpm: "SPM-052/BPKAD/2026",
      noSp2d: "SP2D-047/BPKAD/2026",
      dokFiles: ["BAST-Gedung-Arsip.pdf"],
      nilaiKontrak: 412_000_000,
      masaMulai: "2026-03-01",
      masaSelesai: "2026-06-15",
      bobotProgres: 100,
      status: "SELESAI",
      keterangan:
        "Pekerjaan cat ulang, waterproofing atap, dan penggantian lampu LED telah selesai tepat waktu.",
      createdBy: "usr-op-2",
      updatedOffset: -30,
      gambarSpecs: [
        {
          title: "Gedung Arsip Utama",
          subtitle: "Finishing Cat Eksterior",
          color: "#0ea5e9",
          caption: "Tampak depan gedung pasca pengecatan",
        },
      ],
    },
    // 9. BERJALAN + AMAN + sebagian dokumen (RAB, SPK, JP saja)
    {
      id: "pkj-09",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2026-009",
      namaPekerjaan: "Pengadaan Meubelair Sekolah Menengah Kejuruan",
      instansiId: "ins-2",
      perusahaanId: "per-3",
      nomorSpk: "SPK/009/DISDIK/2026",
      rabNominal: 760_000_000,
      rabFile: "RAB-Meubelair-SMK.pdf",
      jaminanPelaksanaanFile: "JP-Meubelair-SMK.pdf",
      nilaiKontrak: 735_000_000,
      masaMulai: "2026-10-01",
      masaSelesai: daysOffset(65),
      bobotProgres: 45,
      status: "BERJALAN",
      keterangan:
        "Produksi meja dan kursi praktik batch pertama selesai di pabrik; siap pengiriman bertahap.",
      createdBy: "usr-op-1",
      updatedOffset: -4,
      gambarSpecs: [
        {
          title: "Workshop Produksi",
          subtitle: "Batch 1 Meja & Kursi SMK — 45%",
          color: "#b45309",
          caption: "Inspeksi kualitas pengelasan rangka besi",
        },
      ],
    },
    // 10. BERJALAN + nilai terbesar (Rp 6,5 M) + 3 foto + Dok (2)
    {
      id: "pkj-10",
      kategori: "REHAB_RENOVASI",
      nomer: "RHN-2026-010",
      namaPekerjaan: "Pembangunan Gedung Ruang Rawat Inap Kelas III RSUD",
      instansiId: "ins-3",
      perusahaanId: "per-1",
      nomorSpk: "SPK/010/DINKES/2026",
      rabNominal: 6_850_000_000,
      rabFile: "RAB-Rawat-Inap-RSUD.pdf",
      jaminanPelaksanaanFile: "JP-Rawat-Inap-RSUD.pdf",
      bpjsFile: "BPJS-Rawat-Inap-RSUD.pdf",
      bpjsKetenagakerjaanFile: "BPJS-TK-Rawat-Inap-RSUD.pdf",
      dokFiles: [
        "Laporan-Uji-Beton-K300.pdf",
        "Izin-IMB-Gedung-RSUD.pdf",
      ],
      nilaiKontrak: 6_500_000_000,
      masaMulai: "2026-05-01",
      masaSelesai: daysOffset(110),
      bobotProgres: 54,
      status: "BERJALAN",
      keterangan:
        "Struktur kolom dan balok lantai 3 selesai pengecoran; lanjut pekerjaan pasangan bata ringan.",
      createdBy: "usr-admin-1",
      updatedOffset: -1,
      gambarSpecs: [
        {
          title: "Struktur Lantai 3",
          subtitle: "Pengecoran Pelat Atap — 54%",
          color: "#0f766e",
          caption: "Tampak timur pekerjaan struktur utama",
        },
        {
          title: "Area Mekanikal",
          subtitle: "Shaft Pipa Gas Medis",
          color: "#1e40af",
          caption: "Persiapan jalur pipa oksigen sentral",
        },
        {
          title: "Pengawasan Mutu",
          subtitle: "Uji Slump Beton",
          color: "#334155",
          caption: "Pengambilan sampel silinder beton",
        },
      ],
    },
    // 11. BERJALAN + baru mulai + foto 0 + hanya RAB & SPK
    {
      id: "pkj-11",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2026-011",
      namaPekerjaan: "Pengadaan Armada Truk Pengangkut Sampah Hidrolik",
      instansiId: "ins-6",
      perusahaanId: "per-5",
      nomorSpk: "SPK/011/DISHUB/2026",
      rabNominal: 2_100_000_000,
      rabFile: "RAB-Truk-Sampah-2026.pdf",
      nilaiKontrak: 2_040_000_000,
      masaMulai: "2026-11-10",
      masaSelesai: daysOffset(85),
      bobotProgres: 30,
      status: "BERJALAN",
      keterangan:
        "Karoseri hidrolik dalam proses perakitan; belum ada foto dokumentasi lapangan.",
      createdBy: "usr-op-2",
      updatedOffset: -5,
    },
    // 12. TERKENDALA + OVERDUE berat (-18 hr) + LEBIH dari RAB + keterangan panjang
    {
      id: "pkj-12",
      kategori: "REHAB_RENOVASI",
      nomer: "RHN-2026-012",
      namaPekerjaan: "Perbaikan Jembatan Penghubung Desa Sukamaju",
      instansiId: "ins-1",
      perusahaanId: "per-1",
      nomorSpk: "SPK/012/DPUTR/2026",
      rabNominal: 2_450_000_000,
      jaminanPelaksanaanFile: "JP-Jembatan-Sukamaju.pdf",
      nilaiKontrak: 2_580_000_000,
      masaMulai: "2026-04-20",
      masaSelesai: daysOffset(-18),
      bobotProgres: 48,
      status: "TERKENDALA",
      keterangan:
        "Terlambat akibat debit sungai meningkat drastis selama tiga minggu berturut-turut sehingga pondasi abutment sisi selatan harus dikeringkan ulang menggunakan pompa tambahan. Sedang dibahas surat peringatan dan adendum biaya perkuatan bronjong.",
      createdBy: "usr-admin-1",
      updatedOffset: -2,
      gambarSpecs: [
        {
          title: "Abutment Selatan",
          subtitle: "Dewatering Pondasi",
          color: "#be123c",
          caption: "Genangan air menghambat pengecoran pier",
        },
      ],
    },
    // 13. TERKENDALA + H3 (+3 hr) + kritis
    {
      id: "pkj-13",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2026-013",
      namaPekerjaan: "Pengadaan Server Backup Multi-Lokasi & Lisensi Storage",
      instansiId: "ins-5",
      perusahaanId: "per-4",
      nomorSpk: "SPK/013/DISKOMINFO/2026",
      rabNominal: 880_000_000,
      rabFile: "RAB-Server-Backup-2026.pdf",
      jaminanPelaksanaanFile: "JP-Server-Backup.pdf",
      bpjsFile: "BPJS-Server-Backup.pdf",
      noSpm: "SPM-061/KOMINFO/2026",
      nilaiKontrak: 845_000_000,
      masaMulai: "2026-09-15",
      masaSelesai: daysOffset(3),
      bobotProgres: 67,
      status: "TERKENDALA",
      keterangan:
        "Dua unit array disk NVMe tertahan di proses bea cukai; vendor menjanjikan pengiriman ekspres besok.",
      createdBy: "usr-op-1",
      updatedOffset: -1,
      gambarSpecs: [
        {
          title: "Unit Rack 2U",
          subtitle: "Konfigurasi RAID6",
          color: "#b91c1c",
          caption: "Pengujian sementara server utama",
        },
        {
          title: "Log Replikasi",
          subtitle: "Sync DR Site 67%",
          color: "#9a3412",
          caption: "Monitoring replikasi awal antar data center",
        },
      ],
    },
    // 14. BERJALAN + H7 (+6 hr) + 0 foto + JP + Jaminan Pem. + Dok (1)
    {
      id: "pkj-14",
      kategori: "REHAB_RENOVASI",
      nomer: "RHN-2026-014",
      namaPekerjaan: "Pengecatan & Perbaikan Pagar Keliling Terminal Induk",
      instansiId: "ins-6",
      perusahaanId: "per-2",
      nomorSpk: "SPK/014/DISHUB/2026",
      jaminanPelaksanaanFile: "JP-Pagar-Terminal.pdf",
      jaminanPemeliharaanFile: "JPem-Pagar-Terminal.pdf",
      dokFiles: ["Laporan-Mingguan-Terminal.pdf"],
      nilaiKontrak: 385_000_000,
      rabNominal: 410_000_000,
      masaMulai: "2026-10-10",
      masaSelesai: daysOffset(6),
      bobotProgres: 73,
      status: "BERJALAN",
      keterangan:
        "Sisi utara dan barat pagar selesai dicat; tinggal penyelesaian gerbang keluar.",
      createdBy: "usr-op-2",
      updatedOffset: -3,
    },
    // 15. BERJALAN + progres awal 12.5% + 0 foto + SPK & JP
    {
      id: "pkj-15",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2026-015",
      namaPekerjaan: "Implementasi Sistem E-Arsip Digital & Scanner Massal",
      instansiId: "ins-4",
      perusahaanId: "per-4",
      nomorSpk: "SPK/015/BPKAD/2026",
      rabNominal: 540_000_000,
      jaminanPelaksanaanFile: "JP-EArsip-BPKAD.pdf",
      nilaiKontrak: 515_000_000,
      masaMulai: "2026-11-20",
      masaSelesai: daysOffset(150),
      bobotProgres: 12.5,
      status: "BERJALAN",
      keterangan:
        "Kick-off meeting dan analisis kebutuhan klasifikasi arsip sudah diselesaikan.",
      createdBy: "usr-op-1",
      updatedOffset: -6,
    },
    // 16. BERJALAN + EDGE CASE nilaiKontrak = 0 (rab > 0)
    {
      id: "pkj-16",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2026-016",
      namaPekerjaan: "Pengadaan Genset Cadangan Kantor Layanan Terpadu",
      instansiId: "ins-4",
      perusahaanId: "per-8",
      nomorSpk: "SPK/016/BPKAD/2026",
      rabNominal: 360_000_000,
      rabFile: "RAB-Genset-Cadangan.pdf",
      nilaiKontrak: 0,
      masaMulai: "2026-10-05",
      masaSelesai: daysOffset(95),
      bobotProgres: 58,
      status: "BERJALAN",
      keterangan:
        "Skenario pengujian nilai kontrak belum diinput (Rp 0) meski RAB sudah tersedia.",
      createdBy: "usr-admin-1",
      updatedOffset: -7,
      gambarSpecs: [
        {
          title: "Pondasi Genset",
          subtitle: "Pengecoran Dudukan Karet",
          color: "#475569",
          caption: "Persiapan landasan genset silent 150 kVA",
        },
      ],
    },
    // 17. TERKENDALA + OVERDUE (-3 hr) + PAS (= RAB) + SPM ada, SP2D belum
    {
      id: "pkj-17",
      kategori: "REHAB_RENOVASI",
      nomer: "RHN-2026-017",
      namaPekerjaan:
        "Rehabilitasi Puskesmas Pembantu, Ruang Tunggu Pasien, dan Area Parkir Kecamatan Timur",
      instansiId: "ins-3",
      perusahaanId: "per-5",
      nomorSpk: "SPK/017/DINKES/2026",
      rabNominal: 620_000_000,
      rabFile: "RAB-Pustu-Timur.pdf",
      jaminanPelaksanaanFile: "JP-Pustu-Timur.pdf",
      bpjsFile: "BPJS-Pustu-Timur.pdf",
      noSpm: "SPM-077/DINKES/2026",
      dokFiles: ["BA-Pemeriksaan-Lapangan-Pustu.pdf"],
      nilaiKontrak: 620_000_000,
      masaMulai: "2026-06-01",
      masaSelesai: daysOffset(-3),
      bobotProgres: 76,
      status: "TERKENDALA",
      keterangan:
        "Menunggu pencairan termin ketiga (SP2D belum terbit) dan revisi kanopi area parkir.",
      createdBy: "usr-op-1",
      updatedOffset: -1,
      gambarSpecs: [
        {
          title: "Ruang Tunggu Pasien",
          subtitle: "Pemasangan Keramik 76%",
          color: "#0d9488",
          caption: "Pekerjaan finishing lantai dan dinding",
        },
        {
          title: "Area Parkir",
          subtitle: "Paving Block Sisi Kanan",
          color: "#64748b",
          caption: "Pemasangan paving block dan drainase tepi",
        },
      ],
    },
    // 18. SELESAI + TAHUN 2025 + 100% LENGKAP
    {
      id: "pkj-18",
      kategori: "REHAB_RENOVASI",
      nomer: "RHN-2025-001",
      namaPekerjaan: "Peningkatan Jalan Poros Kecamatan Utara Tahun 2025",
      instansiId: "ins-1",
      perusahaanId: "per-1",
      nomorSpk: "SPK/088/DPUTR/2025",
      rabNominal: 3_400_000_000,
      rabFile: "RAB-Jalan-Poros-2025.pdf",
      jaminanPelaksanaanFile: "JP-Jalan-Poros-2025.pdf",
      jaminanPemeliharaanFile: "JPem-Jalan-Poros-2025.pdf",
      bpjsFile: "BPJS-Jalan-Poros-2025.pdf",
      noSpm: "SPM-210/DPUTR/2025",
      noSp2d: "SP2D-198/DPUTR/2025",
      bpjsKetenagakerjaanFile: "BPJS-TK-Jalan-Poros-2025.pdf",
      dokFiles: [
        "BAST-Jalan-Poros-2025.pdf",
        "Uji-Kepadatan-Aspal-2025.pdf",
      ],
      nilaiKontrak: 3_250_000_000,
      masaMulai: "2025-03-10",
      masaSelesai: "2025-10-15",
      bobotProgres: 100,
      status: "SELESAI",
      keterangan:
        "Paket tahun anggaran 2025 selesai 100% dan telah melewati pemeriksaan BPK.",
      createdBy: "usr-admin-1",
      updatedOffset: -90,
      gambarSpecs: [
        {
          title: "Pengaspalan Hotmix",
          subtitle: "KM 0.0 – 4.5 (100%)",
          color: "#0369a1",
          caption: "Hasil akhir perkerasan aspal dua lapis",
        },
        {
          title: "Marka Jalan",
          subtitle: "Cat Termoplastik Putih",
          color: "#1e3a8a",
          caption: "Pemasangan marka dan rambu peringatan",
        },
      ],
    },
    // 19. SELESAI + TAHUN 2025 + lengkap kecuali Jaminan Pemeliharaan
    {
      id: "pkj-19",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2025-002",
      namaPekerjaan: "Pengadaan Ambulance Transport Puskesmas Keliling 2025",
      instansiId: "ins-3",
      perusahaanId: "per-7",
      nomorSpk: "SPK/091/DINKES/2025",
      rabNominal: 1_950_000_000,
      rabFile: "RAB-Ambulance-2025.pdf",
      jaminanPelaksanaanFile: "JP-Ambulance-2025.pdf",
      bpjsFile: "BPJS-Ambulance-2025.pdf",
      noSpm: "SPM-215/DINKES/2025",
      noSp2d: "SP2D-204/DINKES/2025",
      bpjsKetenagakerjaanFile: "BPJS-TK-Ambulance-2025.pdf",
      dokFiles: ["BAST-Ambulance-2025.pdf"],
      nilaiKontrak: 1_880_000_000,
      masaMulai: "2025-05-01",
      masaSelesai: "2025-11-20",
      bobotProgres: 100,
      status: "SELESAI",
      keterangan: "Tiga unit ambulance transport telah diserahterimakan ke puskesmas.",
      createdBy: "usr-op-1",
      updatedOffset: -75,
      gambarSpecs: [
        {
          title: "Unit Ambulance",
          subtitle: "Serah Terima 3 Unit",
          color: "#059669",
          caption: "Pengecekan kelengkapan medis dan sirine",
        },
      ],
    },
    // 20. DIBATALKAN + TAHUN 2025 + 0 foto + SPK saja
    {
      id: "pkj-20",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2025-003",
      namaPekerjaan: "Pengadaan Lisensi Software Akuntansi Daerah 2025",
      instansiId: "ins-4",
      perusahaanId: "per-4",
      nomorSpk: "SPK/099/BPKAD/2025",
      rabNominal: 480_000_000,
      nilaiKontrak: 460_000_000,
      masaMulai: "2025-06-01",
      masaSelesai: "2025-09-30",
      bobotProgres: 15,
      status: "DIBATALKAN",
      keterangan:
        "Dibatalkan karena migrasi ke aplikasi terpusat nasional; diproses ulang pada tahun berikutnya.",
      createdBy: "usr-admin-1",
      updatedOffset: -120,
    },
    // 21. DIBATALKAN + dokumen kosong + bobot 0
    {
      id: "pkj-21",
      kategori: "REHAB_RENOVASI",
      nomer: "RHN-2026-018",
      namaPekerjaan: "Renovasi Lapangan Olahraga Terbuka Kecamatan Selatan",
      instansiId: "ins-2",
      perusahaanId: "per-6",
      rabNominal: 720_000_000,
      nilaiKontrak: 690_000_000,
      masaMulai: "2026-02-15",
      masaSelesai: "2026-05-30",
      bobotProgres: 0,
      status: "DIBATALKAN",
      keterangan:
        "Paket dibatalkan sebelum mobilisasi akibat realokasi anggaran darurat.",
      createdBy: "usr-op-2",
      updatedOffset: -60,
    },
    // 22. DIBATALKAN + lebih dari RAB + dokumen sebagian + 1 foto
    {
      id: "pkj-22",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2026-019",
      namaPekerjaan: "Pengadaan Lampu Penerangan Jalan Umum Tenaga Surya",
      instansiId: "ins-6",
      perusahaanId: "per-8",
      nomorSpk: "SPK/019/DISHUB/2026",
      rabNominal: 1_100_000_000,
      jaminanPelaksanaanFile: "JP-PJU-TS-2026.pdf",
      bpjsFile: "BPJS-PJU-TS-2026.pdf",
      noSpm: "SPM-018/DISHUB/2026",
      nilaiKontrak: 1_140_000_000,
      masaMulai: "2026-03-01",
      masaSelesai: "2026-07-01",
      bobotProgres: 22,
      status: "DIBATALKAN",
      keterangan:
        "Kontrak diputus sepihak setelah evaluasi teknis menunjukkan baterai tidak memenuhi TKDN.",
      createdBy: "usr-admin-1",
      updatedOffset: -45,
      gambarSpecs: [
        {
          title: "Sampel Tiang PJU",
          subtitle: "Evaluasi Teknis Ditolak",
          color: "#52525b",
          caption: "Unit uji coba sebelum pemutusan kontrak",
        },
      ],
    },
    // 23. DRAFT + RAB file saja (tidak muncul di Dashboard)
    {
      id: "pkj-23",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2026-020",
      namaPekerjaan: "Pengadaan Peralatan Studio Multimedia Pendidikan",
      instansiId: "ins-2",
      perusahaanId: "per-5",
      rabNominal: 325_000_000,
      rabFile: "Draft-RAB-Studio-Multimedia.pdf",
      nilaiKontrak: 310_000_000,
      masaMulai: daysOffset(20),
      masaSelesai: daysOffset(120),
      bobotProgres: 0,
      status: "DRAFT",
      keterangan: "Draft awal menunggu persetujuan HPS dari Pejabat Pembuat Komitmen.",
      createdBy: "usr-op-1",
      updatedOffset: -2,
    },
    // 24. DRAFT + minimal (RAB = 0, Nilai = 0, dokumen kosong)
    {
      id: "pkj-24",
      kategori: "REHAB_RENOVASI",
      nomer: "RHN-2026-021",
      namaPekerjaan: "Rencana Rehab Gudang Logistik Kebencanaan",
      instansiId: "ins-1",
      perusahaanId: "per-3",
      rabNominal: 0,
      nilaiKontrak: 0,
      masaMulai: daysOffset(30),
      masaSelesai: daysOffset(180),
      bobotProgres: 0,
      status: "DRAFT",
      keterangan: "Usulan perencanaan awal; nominal dan dokumen belum diunggah.",
      createdBy: "usr-op-2",
      updatedOffset: -1,
    },
    // 25. DRAFT + TAHUN 2025
    {
      id: "pkj-25",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PBJ-2025-004",
      namaPekerjaan: "Arsip Draft Pengadaan Komputer Ujian Sekolah 2025",
      instansiId: "ins-2",
      perusahaanId: "per-4",
      rabNominal: 650_000_000,
      nilaiKontrak: 620_000_000,
      masaMulai: "2025-08-01",
      masaSelesai: "2025-12-15",
      bobotProgres: 0,
      status: "DRAFT",
      keterangan: "Draft tahun 2025 untuk menguji kombinasi tab Draft dan filter Tahun.",
      createdBy: "usr-admin-1",
      updatedOffset: -100,
    },
  ];

  const pekerjaan: Pekerjaan[] = jobSpecs.map(buildPekerjaan);

  const riwayat: PekerjaanRiwayat[] = [
    {
      id: "rw-01",
      pekerjaanId: "pkj-01",
      bobotLama: 45,
      bobotBaru: 68,
      statusLama: "BERJALAN",
      statusBaru: "BERJALAN",
      catatan: "Pekerjaan struktur dinding lantai 1 selesai.",
      changedBy: "usr-op-1",
      createdAt: isoOffset(-35, 10),
    },
    {
      id: "rw-02",
      pekerjaanId: "pkj-01",
      bobotLama: 68,
      bobotBaru: 82,
      statusLama: "BERJALAN",
      statusBaru: "TERKENDALA",
      catatan: "Pengiriman baja ringan terlambat; status diubah menjadi Terkendala.",
      changedBy: "usr-op-1",
      createdAt: isoOffset(-12, 16),
    },
    {
      id: "rw-03",
      pekerjaanId: "pkj-02",
      bobotLama: 70,
      bobotBaru: 91.5,
      statusLama: "BERJALAN",
      statusBaru: "BERJALAN",
      catatan: "Pemasangan core switch selesai, lanjut uji redaman FO.",
      changedBy: "usr-op-1",
      createdAt: isoOffset(-6, 14),
    },
    {
      id: "rw-04",
      pekerjaanId: "pkj-03",
      bobotLama: 60,
      bobotBaru: 88,
      statusLama: "BERJALAN",
      statusBaru: "BERJALAN",
      catatan: "Modul integrasi API selesai development.",
      changedBy: "usr-op-2",
      createdAt: isoOffset(-4, 11),
    },
    {
      id: "rw-05",
      pekerjaanId: "pkj-04",
      bobotLama: 75,
      bobotBaru: 94,
      statusLama: "BERJALAN",
      statusBaru: "BERJALAN",
      catatan: "Alat hematologi selesai dikalibrasi.",
      changedBy: "usr-op-1",
      createdAt: isoOffset(-3, 15),
    },
    {
      id: "rw-06",
      pekerjaanId: "pkj-05",
      bobotLama: 35,
      bobotBaru: 62.5,
      statusLama: "BERJALAN",
      statusBaru: "BERJALAN",
      catatan: "Pemasangan box culvert segmen timur selesai 62.5%.",
      changedBy: "usr-admin-1",
      createdAt: isoOffset(-5, 9),
    },
    {
      id: "rw-07",
      pekerjaanId: "pkj-06",
      bobotLama: 85,
      bobotBaru: 100,
      statusLama: "BERJALAN",
      statusBaru: "SELESAI",
      catatan: "Uji beban thermal 72 jam lulus; berita acara BAST ditandatangani.",
      changedBy: "usr-admin-1",
      createdAt: isoOffset(-18, 15),
    },
    {
      id: "rw-08",
      pekerjaanId: "pkj-07",
      bobotLama: 90,
      bobotBaru: 100,
      statusLama: "BERJALAN",
      statusBaru: "SELESAI",
      catatan: "Seluruh 24 titik kamera aktif di control room.",
      changedBy: "usr-op-2",
      createdAt: isoOffset(-25, 13),
    },
    {
      id: "rw-09",
      pekerjaanId: "pkj-10",
      bobotLama: 32,
      bobotBaru: 54,
      statusLama: "BERJALAN",
      statusBaru: "BERJALAN",
      catatan: "Pengecoran lantai 3 gedung rawat inap selesai.",
      changedBy: "usr-admin-1",
      createdAt: isoOffset(-8, 10),
    },
    {
      id: "rw-10",
      pekerjaanId: "pkj-12",
      bobotLama: 48,
      bobotBaru: 48,
      statusLama: "BERJALAN",
      statusBaru: "TERKENDALA",
      catatan: "Curah hujan tinggi menyebabkan dewatering ulang pondasi selatan.",
      changedBy: "usr-admin-1",
      createdAt: isoOffset(-14, 14),
    },
    {
      id: "rw-11",
      pekerjaanId: "pkj-13",
      bobotLama: 67,
      bobotBaru: 67,
      statusLama: "BERJALAN",
      statusBaru: "TERKENDALA",
      catatan: "Pengiriman modul NVMe tertunda di bea cukai.",
      changedBy: "usr-op-1",
      createdAt: isoOffset(-2, 16),
    },
    {
      id: "rw-12",
      pekerjaanId: "pkj-18",
      bobotLama: 95,
      bobotBaru: 100,
      statusLama: "BERJALAN",
      statusBaru: "SELESAI",
      catatan: "Pemasangan marka jalan selesai; serah terima akhir 2025.",
      changedBy: "usr-admin-1",
      createdAt: isoOffset(-90, 11),
    },
    {
      id: "rw-13",
      pekerjaanId: "pkj-22",
      bobotLama: 22,
      bobotBaru: 22,
      statusLama: "TERKENDALA",
      statusBaru: "DIBATALKAN",
      catatan: "Kontrak diputus sepihak karena baterai tidak memenuhi TKDN.",
      changedBy: "usr-admin-1",
      createdAt: isoOffset(-45, 10),
    },
  ];

  const pengaturan = {
    thresholdPeringatan: 7,
    thresholdKritis: 3,
    highlightBarisKritis: true,
    kopNamaInstansi: "ARSIPKU",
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

  const diffLookups = {
    instansiName: (id: string) =>
      instansi.find((i) => i.id === id)?.nama ?? id,
    perusahaanName: (id: string) =>
      perusahaan.find((p) => p.id === id)?.nama ?? id,
  };

  const byId = (id: string) => pekerjaan.find((p) => p.id === id)!;
  const pkj01 = byId("pkj-01");
  const pkj02 = byId("pkj-02");
  const pkj03 = byId("pkj-03");
  const pkj04 = byId("pkj-04");
  const pkj09 = byId("pkj-09");
  const pkj11 = byId("pkj-11");

  // 1. UBAH - MENUNGGU (Operator 1)
  const pkj01Sebelum = pekerjaanToInput(pkj01);
  const pkj01Usulan = {
    ...pkj01Sebelum,
    bobotProgres: 92,
    status: "BERJALAN" as const,
    masaSelesai: daysOffset(14),
    keterangan:
      "Rangka atap baja ringan telah tiba dan terpasang; progres naik menjadi 92%.",
  };
  const pkj01Diff = diffPekerjaan(pkj01Sebelum, pkj01Usulan, diffLookups);

  // 3. UBAH - DISETUJUI (Admin)
  const pkj02Usulan = pekerjaanToInput(pkj02);
  const pkj02Sebelum = {
    ...pkj02Usulan,
    bobotProgres: 84,
    nilaiKontrak: 1_760_000_000,
  };
  const pkj02Diff = diffPekerjaan(pkj02Sebelum, pkj02Usulan, diffLookups);

  // 4. UBAH - DITOLAK (Admin)
  const pkj04Sebelum = pekerjaanToInput(pkj04);
  const pkj04Usulan = {
    ...pkj04Sebelum,
    bobotProgres: 100,
    status: "SELESAI" as const,
    keterangan: "Alat laboratorium sudah terpasang seluruhnya, mohon ditutup.",
  };
  const pkj04Diff = diffPekerjaan(pkj04Sebelum, pkj04Usulan, diffLookups);

  // 6. UBAH - DIBATALKAN (Operator 1)
  const pkj09Sebelum = pekerjaanToInput(pkj09);
  const pkj09Usulan = {
    ...pkj09Sebelum,
    bobotProgres: 55,
    keterangan: "Salah input batch produksi, pengajuan dibatalkan.",
  };
  const pkj09Diff = diffPekerjaan(pkj09Sebelum, pkj09Usulan, diffLookups);

  const pengajuan: PengajuanPerubahan[] = [
    {
      id: "pgj-01",
      pekerjaanId: pkj01.id,
      tipe: "UBAH",
      status: "MENUNGGU",
      diajukanOleh: "usr-op-1",
      alasanPengajuan:
        "Update progres lapangan menjadi 92%, status kembali Berjalan, dan ajukan perpanjangan masa selesai.",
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
        "Duplikasi pencatatan paket pengembangan portal; data aktif mengikuti nomor kontrak terbaru.",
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
        "Penyesuaian nilai addendum kontrak dan pembaruan bobot progres pasca instalasi core switch.",
      dataSebelum: pkj02Sebelum,
      dataUsulan: pkj02Usulan,
      daftarPerubahan: pkj02Diff.fields,
      baseUpdatedAt: pkj02.updatedAt,
      ditinjauOleh: "usr-admin-1",
      catatanAdmin: "Disetujui sesuai laporan uji konektivitas rack utama.",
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
        "Unit hematologi sudah terpasang, mohon status diubah menjadi Selesai.",
      dataSebelum: pkj04Sebelum,
      dataUsulan: pkj04Usulan,
      daftarPerubahan: pkj04Diff.fields,
      baseUpdatedAt: pkj04.updatedAt,
      ditinjauOleh: "usr-admin-1",
      catatanAdmin:
        "Lampirkan berita acara pelatihan staf analis sebelum status diubah menjadi Selesai.",
      ditinjauAt: isoOffset(-1, 11),
      createdAt: isoOffset(-2, 9),
      updatedAt: isoOffset(-1, 11),
    },
    {
      id: "pgj-05",
      pekerjaanId: pkj11.id,
      tipe: "HAPUS",
      status: "DITOLAK",
      diajukanOleh: "usr-op-2",
      alasanPengajuan: "Mohon hapus paket armada truk karena sempat tertunda.",
      dataSebelum: pekerjaanToInput(pkj11),
      dataUsulan: null,
      daftarPerubahan: [],
      baseUpdatedAt: pkj11.updatedAt,
      ditinjauOleh: "usr-admin-1",
      catatanAdmin: "Paket masih aktif dalam karoseri; tidak perlu dihapus.",
      ditinjauAt: isoOffset(-3, 15),
      createdAt: isoOffset(-4, 10),
      updatedAt: isoOffset(-3, 15),
    },
    {
      id: "pgj-06",
      pekerjaanId: pkj09.id,
      tipe: "UBAH",
      status: "DIBATALKAN",
      diajukanOleh: "usr-op-1",
      alasanPengajuan: "Revisi progres produksi meubelair menjadi 55%.",
      dataSebelum: pkj09Sebelum,
      dataUsulan: pkj09Usulan,
      daftarPerubahan: pkj09Diff.fields,
      baseUpdatedAt: pkj09.updatedAt,
      ditinjauOleh: null,
      catatanAdmin: "",
      ditinjauAt: null,
      createdAt: isoOffset(-5, 13),
      updatedAt: isoOffset(-4, 9),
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
