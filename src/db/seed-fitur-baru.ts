import "dotenv/config";
import { and, eq, isNull } from "drizzle-orm";
import { db, pgClient } from "./index";
import { user as authUser } from "./auth-schema";
import {
  instansi,
  notifikasiPengajuan,
  pekerjaan,
  pekerjaanDokumenKelengkapan,
  pekerjaanDokumentasi,
  pekerjaanGambar,
  pengajuanPerubahan,
  perusahaan,
} from "./schema";
import { diffPekerjaan, pekerjaanToInput } from "@/lib/diff-pekerjaan";
import type {
  DokumenKelengkapanJenis,
  NotifPengajuanEvent,
  Pekerjaan,
  PekerjaanDokumenKelengkapan,
  PekerjaanDokumentasi,
  PekerjaanGambar,
  PekerjaanInput,
} from "@/types/domain";

function daysAgo(days: number, hour = 9): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hour, 15, 0, 0);
  return d;
}

function isoDateOffset(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function rowToDomainPekerjaan(
  row: typeof pekerjaan.$inferSelect,
  gambar: PekerjaanGambar[],
  dokumentasi: PekerjaanDokumentasi[],
  dokumenKelengkapan: PekerjaanDokumenKelengkapan[]
): Pekerjaan {
  return {
    id: row.id,
    kategori: row.kategori,
    nomer: row.nomer,
    namaPekerjaan: row.namaPekerjaan,
    instansiId: row.instansiId,
    perusahaanId: row.perusahaanId,
    nomorSpk: row.nomorSpk ?? null,
    jaminanPelaksanaan: row.jaminanPelaksanaan ?? null,
    jaminanPelaksanaanFileName: row.jaminanPelaksanaanFileName ?? null,
    jaminanPelaksanaanFileUrl: row.jaminanPelaksanaanFileUrl ?? null,
    jaminanPemeliharaan: row.jaminanPemeliharaan ?? null,
    jaminanPemeliharaanFileName: row.jaminanPemeliharaanFileName ?? null,
    jaminanPemeliharaanFileUrl: row.jaminanPemeliharaanFileUrl ?? null,
    noSpm: row.noSpm ?? null,
    noSp2d: row.noSp2d ?? null,
    bpjsKetenagakerjaan: row.bpjsKetenagakerjaan ?? null,
    bpjsKetenagakerjaanFileName: row.bpjsKetenagakerjaanFileName ?? null,
    bpjsKetenagakerjaanFileUrl: row.bpjsKetenagakerjaanFileUrl ?? null,
    rabNominal: Number(row.rabNominal),
    rabFileName: row.rabFileName ?? null,
    rabFileUrl: row.rabFileUrl ?? null,
    dokumentasiFileName: row.dokumentasiFileName ?? null,
    dokumentasiFileUrl: row.dokumentasiFileUrl ?? null,
    nilaiKontrak: Number(row.nilaiKontrak),
    masaMulai: row.masaMulai,
    masaSelesai: row.masaSelesai,
    bobotProgres: Number(row.bobotProgres),
    status: row.status,
    keterangan: row.keterangan ?? "",
    gambar,
    dokumentasi,
    dokumenKelengkapan,
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
  };
}

async function main() {
  console.log("Mulai seed inkremental fitur baru (tanpa menghapus data lama)...");

  const allUsers = await db.select().from(authUser);
  const byUsername = new Map(
    allUsers.map((u) => [(u.username ?? "").toLowerCase(), u])
  );
  const adminUser =
    byUsername.get("admin") ?? allUsers.find((u) => u.role === "admin");
  const op1User =
    byUsername.get("operator") ?? allUsers.find((u) => u.role === "operator");
  const op2User = byUsername.get("ahmad.fauzi") ?? op1User;

  if (!adminUser || !op1User || !op2User) {
    throw new Error("Akun admin/operator tidak ditemukan di better_auth.user.");
  }

  const instansiRows = await db.select().from(instansi);
  const perusahaanRows = await db.select().from(perusahaan);
  const instansiNameMap = new Map(instansiRows.map((i) => [i.id, i.nama]));
  const perusahaanNameMap = new Map(perusahaanRows.map((p) => [p.id, p.nama]));

  const kominfo =
    instansiRows.find((i) => /komunikasi/i.test(i.nama)) ?? instansiRows[0];
  const pu =
    instansiRows.find((i) => /pekerjaan umum/i.test(i.nama)) ?? instansiRows[0];
  const disdik =
    instansiRows.find((i) => /pendidikan/i.test(i.nama)) ?? instansiRows[0];
  const tekno =
    perusahaanRows.find((p) => /tekno/i.test(p.nama)) ?? perusahaanRows[0];
  const karya =
    perusahaanRows.find((p) => /karya/i.test(p.nama)) ?? perusahaanRows[0];
  const sinar =
    perusahaanRows.find((p) => /sinar/i.test(p.nama)) ?? perusahaanRows[0];

  if (!kominfo || !pu || !disdik || !tekno || !karya || !sinar) {
    throw new Error("Master instansi/perusahaan belum tersedia.");
  }

  // 1. Tambah 1 pekerjaan SELESAI Lengkap Semua + 2 Draft baru dengan Tgl Masuk Draft berbeda
  const newJobsSpec = [
    {
      kategori: "PENGADAAN_BARANG_JASA" as const,
      nomer: "PBJ-2026-099",
      namaPekerjaan:
        "Pengadaan Infrastruktur Data Center Terpadu & Perangkat Keamanan (Paket Lengkap)",
      instansiId: kominfo.id,
      perusahaanId: tekno.id,
      nomorSpk: "SPK/099/DISKOM/2026",
      jaminanPelaksanaanFileName: "JP-DataCenter-099.pdf",
      jaminanPelaksanaanFileUrl: "#mock-jp-pbj-099",
      jaminanPemeliharaanFileName: "JPem-DataCenter-099.pdf",
      jaminanPemeliharaanFileUrl: "#mock-jpem-pbj-099",
      noSpm: "SPM/099/BPKAD/2026",
      noSp2d: "SP2D/099/BPKAD/2026",
      bpjsKetenagakerjaanFileName: "BPJS-TK-DataCenter-099.pdf",
      bpjsKetenagakerjaanFileUrl: "#mock-bpjstk-pbj-099",
      rabNominal: "1850000000.00",
      rabFileName: "RAB-DataCenter-099.pdf",
      rabFileUrl: "#mock-rab-pbj-099",
      dokumentasiFileName: "Foto-Instalasi-DataCenter-099.jpg",
      dokumentasiFileUrl: "#mock-dok-pbj-099-1",
      nilaiKontrak: "1795000000.00",
      masaMulai: isoDateOffset(-90),
      masaSelesai: isoDateOffset(-10),
      bobotProgres: "100.00",
      status: "SELESAI" as const,
      keterangan:
        "Paket contoh dengan seluruh indikator & 4/4 dokumen kelengkapan terpenuhi.",
      createdBy: adminUser.id,
      updatedBy: adminUser.id,
      createdAt: daysAgo(92, 8),
      updatedAt: daysAgo(1, 14),
      withGambar: true,
      withDok: true,
    },
    {
      kategori: "PENGADAAN_BARANG_JASA" as const,
      nomer: "PBJ-2026-097",
      namaPekerjaan: "Pengadaan Perangkat Audio Visual Ruang Rapat Utama",
      instansiId: disdik.id,
      perusahaanId: sinar.id,
      nomorSpk: null,
      jaminanPelaksanaanFileName: null,
      jaminanPelaksanaanFileUrl: null,
      jaminanPemeliharaanFileName: null,
      jaminanPemeliharaanFileUrl: null,
      noSpm: null,
      noSp2d: null,
      bpjsKetenagakerjaanFileName: null,
      bpjsKetenagakerjaanFileUrl: null,
      rabNominal: "245000000.00",
      rabFileName: "RAB-AV-Rapat-097.pdf",
      rabFileUrl: "#mock-rab-pbj-097",
      dokumentasiFileName: null,
      dokumentasiFileUrl: null,
      nilaiKontrak: "0.00",
      masaMulai: isoDateOffset(14),
      masaSelesai: isoDateOffset(75),
      bobotProgres: "0.00",
      status: "DRAFT" as const,
      keterangan: "Draft baru masuk hari ini (RAB sudah terunggah).",
      createdBy: op1User.id,
      updatedBy: op1User.id,
      createdAt: new Date(),
      updatedAt: new Date(),
      withGambar: false,
      withDok: false,
    },
    {
      kategori: "REHAB_RENOVASI" as const,
      nomer: "RHN-2026-098",
      namaPekerjaan: "Renovasi Atap & Plafon Aula Pertemuan Daerah",
      instansiId: pu.id,
      perusahaanId: karya.id,
      nomorSpk: null,
      jaminanPelaksanaanFileName: null,
      jaminanPelaksanaanFileUrl: null,
      jaminanPemeliharaanFileName: null,
      jaminanPemeliharaanFileUrl: null,
      noSpm: null,
      noSp2d: null,
      bpjsKetenagakerjaanFileName: null,
      bpjsKetenagakerjaanFileUrl: null,
      rabNominal: "680000000.00",
      rabFileName: null,
      rabFileUrl: null,
      dokumentasiFileName: null,
      dokumentasiFileUrl: null,
      nilaiKontrak: "0.00",
      masaMulai: isoDateOffset(20),
      masaSelesai: isoDateOffset(120),
      bobotProgres: "0.00",
      status: "DRAFT" as const,
      keterangan: "Draft masuk 2 hari lalu (belum ada file RAB).",
      createdBy: op1User.id,
      updatedBy: op1User.id,
      createdAt: daysAgo(2, 10),
      updatedAt: daysAgo(2, 10),
      withGambar: false,
      withDok: false,
    },
  ];

  let addedJobs = 0;
  for (const spec of newJobsSpec) {
    const [existing] = await db
      .select({ id: pekerjaan.id })
      .from(pekerjaan)
      .where(and(eq(pekerjaan.nomer, spec.nomer), isNull(pekerjaan.deletedAt)))
      .limit(1);

    if (existing) continue;

    const { withGambar, withDok, ...values } = spec;
    const [inserted] = await db.insert(pekerjaan).values(values).returning();
    addedJobs += 1;

    if (withGambar) {
      await db.insert(pekerjaanGambar).values([
        {
          pekerjaanId: inserted.id,
          fileUrl: "#mock-img-pbj-099-1",
          fileName: "Rack-Server-Utama.jpg",
          mimeType: "image/jpeg",
          fileSize: 482000,
          caption: "Pemasangan rack server utama dan cabling terstruktur",
          urutan: 1,
          uploadedBy: adminUser.id,
          createdAt: daysAgo(25, 11),
        },
        {
          pekerjaanId: inserted.id,
          fileUrl: "#mock-img-pbj-099-2",
          fileName: "Uji-Beban-UPS.jpg",
          mimeType: "image/jpeg",
          fileSize: 391000,
          caption: "Hasil uji beban sistem UPS dan firewall",
          urutan: 2,
          uploadedBy: adminUser.id,
          createdAt: daysAgo(12, 14),
        },
      ]);
    }

    if (withDok) {
      await db.insert(pekerjaanDokumentasi).values([
        {
          pekerjaanId: inserted.id,
          fileUrl: "#mock-dok-pbj-099-1",
          fileName: "Foto-Instalasi-DataCenter-099.jpg",
          mimeType: "image/jpeg",
          fileSize: 512000,
          urutan: 1,
          uploadedBy: adminUser.id,
          createdAt: daysAgo(15, 10),
        },
        {
          pekerjaanId: inserted.id,
          fileUrl: "#mock-dok-pbj-099-2",
          fileName: "BAST-DataCenter-099.pdf",
          mimeType: "application/pdf",
          fileSize: 320400,
          urutan: 2,
          uploadedBy: adminUser.id,
          createdAt: daysAgo(10, 15),
        },
      ]);
    }
  }
  console.log(`Pekerjaan baru ditambahkan: ${addedJobs}`);

  // Ambil ulang pekerjaan aktif untuk referensi dokumen kelengkapan & pengajuan
  const activeJobs = await db
    .select()
    .from(pekerjaan)
    .where(isNull(pekerjaan.deletedAt));
  const jobByNomer = new Map(activeJobs.map((j) => [j.nomer, j]));

  // 2. Seed Dokumen Kelengkapan (variasi 4/4, 3/4, 2/4, 1/4)
  type KelSeed = {
    nomer: string;
    items: Array<{
      jenis: DokumenKelengkapanJenis;
      fileName: string;
      mimeType: string;
      fileSize: number;
    }>;
  };

  const kelengkapanSeeds: KelSeed[] = [
    // 4/4 Lengkap (multi-file contoh pada PBJ-2026-099)
    {
      nomer: "PBJ-2026-099",
      items: [
        { jenis: "LAPORAN", fileName: "Laporan-Bulanan-Tahap1.pdf", mimeType: "application/pdf", fileSize: 420100 },
        { jenis: "LAPORAN", fileName: "Laporan-Akhir-UjiTerima.pdf", mimeType: "application/pdf", fileSize: 615200 },
        { jenis: "SHOP_DRAWING", fileName: "Shop-Drawing-Rack-Layout.dwg", mimeType: "application/octet-stream", fileSize: 1280400 },
        { jenis: "SHOP_DRAWING", fileName: "Shop-Drawing-Rack-Layout.pdf", mimeType: "application/pdf", fileSize: 890300 },
        { jenis: "AS_BUILT_DRAWING", fileName: "As-Built-DataCenter-Final.pdf", mimeType: "application/pdf", fileSize: 1024500 },
        { jenis: "CCO", fileName: "CCO-Penyesuaian-Kabel-099.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fileSize: 148200 },
      ],
    },
    {
      nomer: "RHN-2026-006",
      items: [
        { jenis: "LAPORAN", fileName: "Laporan-Renovasi-DC.pdf", mimeType: "application/pdf", fileSize: 512000 },
        { jenis: "SHOP_DRAWING", fileName: "Shop-Drawing-Pendingin-DC.dwg", mimeType: "application/octet-stream", fileSize: 940000 },
        { jenis: "AS_BUILT_DRAWING", fileName: "As-Built-Pendingin-DC.pdf", mimeType: "application/pdf", fileSize: 780000 },
        { jenis: "CCO", fileName: "CCO-Pipa-Presisi-006.pdf", mimeType: "application/pdf", fileSize: 210000 },
      ],
    },
    {
      nomer: "PBJ-2026-007",
      items: [
        { jenis: "LAPORAN", fileName: "Laporan-Pemasangan-CCTV.pdf", mimeType: "application/pdf", fileSize: 380000 },
        { jenis: "SHOP_DRAWING", fileName: "Titik-Kamera-ATCS.pdf", mimeType: "application/pdf", fileSize: 455000 },
        { jenis: "AS_BUILT_DRAWING", fileName: "As-Built-Jaringan-CCTV.zip", mimeType: "application/zip", fileSize: 2450000 },
        { jenis: "CCO", fileName: "Addendum-CCO-007.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fileSize: 132000 },
      ],
    },
    {
      nomer: "RHN-2026-008",
      items: [
        { jenis: "LAPORAN", fileName: "Laporan-Pemeliharaan-BPKAD.pdf", mimeType: "application/pdf", fileSize: 295000 },
        { jenis: "SHOP_DRAWING", fileName: "Shop-Drawing-Interior-008.pdf", mimeType: "application/pdf", fileSize: 410000 },
        { jenis: "AS_BUILT_DRAWING", fileName: "As-Built-Gedung-BPKAD.pdf", mimeType: "application/pdf", fileSize: 520000 },
        { jenis: "CCO", fileName: "CCO-Pemeliharaan-008.pdf", mimeType: "application/pdf", fileSize: 185000 },
      ],
    },
    // 3/4 (belum lengkap)
    {
      nomer: "RHN-2026-010",
      items: [
        { jenis: "LAPORAN", fileName: "Laporan-Mingguan-RSUD.pdf", mimeType: "application/pdf", fileSize: 440000 },
        { jenis: "SHOP_DRAWING", fileName: "Shop-Drawing-Rawat-Inap.dwg", mimeType: "application/octet-stream", fileSize: 1520000 },
        { jenis: "AS_BUILT_DRAWING", fileName: "As-Built-Lantai1-RSUD.pdf", mimeType: "application/pdf", fileSize: 730000 },
      ],
    },
    {
      nomer: "PBJ-2026-002",
      items: [
        { jenis: "LAPORAN", fileName: "Laporan-Uji-FO-Switch.pdf", mimeType: "application/pdf", fileSize: 310000 },
        { jenis: "SHOP_DRAWING", fileName: "Skema-Topologi-FO.pdf", mimeType: "application/pdf", fileSize: 640000 },
        { jenis: "CCO", fileName: "CCO-Panjang-Kabel-002.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fileSize: 98000 },
      ],
    },
    // 2/4
    {
      nomer: "PBJ-2026-004",
      items: [
        { jenis: "LAPORAN", fileName: "Laporan-Instalasi-Lab.pdf", mimeType: "application/pdf", fileSize: 270000 },
        { jenis: "SHOP_DRAWING", fileName: "Layout-Ruang-Lab-Melati.pdf", mimeType: "application/pdf", fileSize: 390000 },
      ],
    },
    {
      nomer: "RHN-2026-005",
      items: [
        { jenis: "LAPORAN", fileName: "Laporan-Drainase-PasarBaru.pdf", mimeType: "application/pdf", fileSize: 480000 },
        { jenis: "CCO", fileName: "CCO-Volume-BoxCulvert.pdf", mimeType: "application/pdf", fileSize: 265000 },
      ],
    },
    // 1/4
    {
      nomer: "PBJ-2026-009",
      items: [
        { jenis: "LAPORAN", fileName: "Laporan-Pengiriman-Meubelair.pdf", mimeType: "application/pdf", fileSize: 195000 },
      ],
    },
    {
      nomer: "PBJ-2026-015",
      items: [
        { jenis: "LAPORAN", fileName: "Laporan-UAT-EArsip.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fileSize: 224000 },
      ],
    },
  ];

  const existingKelRows = await db.select().from(pekerjaanDokumenKelengkapan);
  const existingKelKeys = new Set(
    existingKelRows.map((k) => `${k.pekerjaanId}::${k.jenis}::${k.fileName}`)
  );

  let addedKel = 0;
  for (const seed of kelengkapanSeeds) {
    const job = jobByNomer.get(seed.nomer);
    if (!job) continue;

    for (let idx = 0; idx < seed.items.length; idx += 1) {
      const item = seed.items[idx];
      const key = `${job.id}::${item.jenis}::${item.fileName}`;
      if (existingKelKeys.has(key)) continue;
      await db.insert(pekerjaanDokumenKelengkapan).values({
        pekerjaanId: job.id,
        jenis: item.jenis,
        fileUrl: `#mock-kel-${job.nomer.toLowerCase()}-${item.jenis.toLowerCase()}-${idx + 1}`,
        fileName: item.fileName,
        mimeType: item.mimeType,
        fileSize: item.fileSize,
        urutan: idx + 1,
        uploadedBy: job.createdBy,
        createdAt: daysAgo(Math.max(1, 10 - idx), 11),
      });
      existingKelKeys.add(key);
      addedKel += 1;
    }
  }
  console.log(`Dokumen kelengkapan baru ditambahkan: ${addedKel}`);

  // 3. Siapkan helper untuk membuat snapshot pengajuan akurat dari DB saat ini
  const loadJobDomain = async (nomer: string): Promise<Pekerjaan | null> => {
    const row = jobByNomer.get(nomer);
    if (!row) return null;
    const [gRows, dRows, kRows] = await Promise.all([
      db.select().from(pekerjaanGambar).where(eq(pekerjaanGambar.pekerjaanId, row.id)),
      db.select().from(pekerjaanDokumentasi).where(eq(pekerjaanDokumentasi.pekerjaanId, row.id)),
      db.select().from(pekerjaanDokumenKelengkapan).where(eq(pekerjaanDokumenKelengkapan.pekerjaanId, row.id)),
    ]);
    return rowToDomainPekerjaan(
      row,
      gRows.map((g) => ({
        ...g,
        createdAt: g.createdAt.toISOString(),
      })),
      dRows.map((d) => ({
        ...d,
        createdAt: d.createdAt.toISOString(),
      })),
      kRows.map((k) => ({
        ...k,
        createdAt: k.createdAt.toISOString(),
      }))
    );
  };

  const existingPengajuan = await db.select().from(pengajuanPerubahan);
  const existingPengajuanByKey = new Map(
    existingPengajuan.map((r) => [`${r.pekerjaanId}::${r.alasanPengajuan}`, r])
  );
  const pendingPkjIds = new Set(
    existingPengajuan
      .filter((r) => r.status === "MENUNGGU" || r.status === "PERLU_REVISI")
      .map((r) => r.pekerjaanId)
  );

  const lookups = {
    instansiName: (id: string) => instansiNameMap.get(id) ?? id,
    perusahaanName: (id: string) => perusahaanNameMap.get(id) ?? id,
  };

  type PengajuanSeedSpec = {
    nomer: string;
    status: "MENUNGGU" | "PERLU_REVISI" | "DITOLAK";
    diajukanOleh: string;
    alasanPengajuan: string;
    catatanAdmin: string;
    catatanRevisiField: Record<string, string>;
    dieditOlehAdmin?: boolean;
    adminEditedBy?: string | null;
    adminEditedAt?: Date | null;
    ditinjauOleh?: string | null;
    ditinjauAt?: Date | null;
    createdAt: Date;
    mutate: (base: PekerjaanInput) => PekerjaanInput;
  };

  const pengajuanSpecs: PengajuanSeedSpec[] = [
    {
      nomer: "PBJ-2026-002",
      status: "PERLU_REVISI",
      diajukanOleh: op1User.id,
      alasanPengajuan:
        "[Demo Revisi] Penyesuaian nilai kontrak dan penambahan dokumen CCO sesuai adendum jaringan FO.",
      catatanAdmin:
        "Mohon perbaiki nominal kontrak sesuai berita acara klarifikasi dan lengkapi file CCO yang ditandatangani.",
      catatanRevisiField: {
        nilaiKontrak: "Nominal kontrak belum sesuai angka pada halaman 2 adendum.",
        rabFileName: "Lampiran RAB revisi masih menggunakan versi lama.",
        kelengkapan_CCO: "Harap unggah dokumen CCO dalam format PDF bertanda tangan.",
      },
      ditinjauOleh: adminUser.id,
      ditinjauAt: daysAgo(1, 13),
      createdAt: daysAgo(2, 9),
      mutate: (base) => ({
        ...base,
        nilaiKontrak: base.nilaiKontrak + 45_000_000,
        bobotProgres: Math.min(100, base.bobotProgres + 8),
        keterangan: "Update nilai kontrak dan progres jaringan fiber optic.",
      }),
    },
    {
      nomer: "PBJ-2026-011",
      status: "PERLU_REVISI",
      diajukanOleh: op2User.id,
      alasanPengajuan:
        "[Demo Revisi] Pembaruan nomor SP2D dan dokumen BPJS Ketenagakerjaan armada truk hidrolik.",
      catatanAdmin:
        "Nomor SP2D belum sesuai format bendahara dan lampiran BPJS Ketenagakerjaan belum terbaca jelas.",
      catatanRevisiField: {
        noSp2d: "Gunakan format SP2D/XXX/BPKAD/2026 sesuai dokumen pencairan.",
        bpjsKetenagakerjaan: "Mohon unggah ulang scan BPJS Ketenagakerjaan resolusi lebih jelas.",
      },
      ditinjauOleh: adminUser.id,
      ditinjauAt: daysAgo(1, 15),
      createdAt: daysAgo(3, 10),
      mutate: (base) => ({
        ...base,
        noSp2d: "SP2D-DRAFT-011",
        bobotProgres: Math.min(100, base.bobotProgres + 5),
      }),
    },
    {
      nomer: "PBJ-2026-004",
      status: "MENUNGGU",
      diajukanOleh: op1User.id,
      alasanPengajuan:
        "[Demo Diedit Admin] Pembaruan progres alat laboratorium hematologi & nomor SPM.",
      catatanAdmin:
        "Admin telah merapikan penulisan nomor SPM dan keterangan sebelum persetujuan akhir.",
      catatanRevisiField: {},
      dieditOlehAdmin: true,
      adminEditedBy: adminUser.id,
      adminEditedAt: daysAgo(0, 8),
      createdAt: daysAgo(1, 11),
      mutate: (base) => ({
        ...base,
        noSpm: "SPM/004/DINKES/2026",
        bobotProgres: Math.min(100, base.bobotProgres + 4),
        keterangan: "Alat telah tiba di Puskesmas Melati dan siap uji fungsi (dirapikan Admin).",
      }),
    },
    {
      nomer: "PBJ-2026-009",
      status: "DITOLAK",
      diajukanOleh: op1User.id,
      alasanPengajuan:
        "[Demo Ditolak - Bisa Diedit Admin] Revisi nomor SPK dan pembaruan foto pekerjaan meubelair SMK.",
      catatanAdmin:
        "Nomor SPK tidak cocok dengan kontrak asli. Admin dapat langsung mengedit pengajuan ini atau meminta Operator memperbaiki.",
      catatanRevisiField: {
        nomorSpk: "Pastikan kode instansi pada Nomor SPK adalah DISDIK.",
        dokumentasiFileName: "Tambahkan foto pekerjaan pengiriman meubelair tahap akhir.",
      },
      ditinjauOleh: adminUser.id,
      ditinjauAt: daysAgo(0, 10),
      createdAt: daysAgo(4, 14),
      mutate: (base) => ({
        ...base,
        nomorSpk: "SPK/009/SALAH/2026",
        bobotProgres: Math.min(100, base.bobotProgres + 10),
      }),
    },
  ];

  const seededPengajuanIds = new Map<string, { id: string; pekerjaanId: string; nama: string; nomer: string }>();
  let addedPengajuan = 0;

  for (const spec of pengajuanSpecs) {
    const jobDomain = await loadJobDomain(spec.nomer);
    if (!jobDomain) continue;

    const key = `${jobDomain.id}::${spec.alasanPengajuan}`;
    const existing = existingPengajuanByKey.get(key);
    if (existing) {
      seededPengajuanIds.set(spec.nomer, {
        id: existing.id,
        pekerjaanId: jobDomain.id,
        nama: jobDomain.namaPekerjaan,
        nomer: jobDomain.nomer,
      });
      continue;
    }

    if (
      (spec.status === "MENUNGGU" || spec.status === "PERLU_REVISI") &&
      pendingPkjIds.has(jobDomain.id)
    ) {
      continue;
    }

    const before = pekerjaanToInput(jobDomain);
    const after = spec.mutate(before);
    const diff = diffPekerjaan(before, after, lookups);

    const [inserted] = await db
      .insert(pengajuanPerubahan)
      .values({
        pekerjaanId: jobDomain.id,
        tipe: "UBAH",
        status: spec.status,
        diajukanOleh: spec.diajukanOleh,
        alasanPengajuan: spec.alasanPengajuan,
        dataSebelum: before,
        dataUsulan: after,
        daftarPerubahan: diff.fields,
        baseUpdatedAt: new Date(jobDomain.updatedAt),
        ditinjauOleh: spec.ditinjauOleh ?? null,
        catatanAdmin: spec.catatanAdmin,
        catatanRevisiField: spec.catatanRevisiField,
        dieditOlehAdmin: Boolean(spec.dieditOlehAdmin),
        adminEditedAt: spec.adminEditedAt ?? null,
        adminEditedBy: spec.adminEditedBy ?? null,
        ditinjauAt: spec.ditinjauAt ?? null,
        createdAt: spec.createdAt,
        updatedAt: spec.adminEditedAt ?? spec.ditinjauAt ?? spec.createdAt,
      })
      .returning({ id: pengajuanPerubahan.id });

    seededPengajuanIds.set(spec.nomer, {
      id: inserted.id,
      pekerjaanId: jobDomain.id,
      nama: jobDomain.namaPekerjaan,
      nomer: jobDomain.nomer,
    });
    if (spec.status === "MENUNGGU" || spec.status === "PERLU_REVISI") {
      pendingPkjIds.add(jobDomain.id);
    }
    addedPengajuan += 1;
  }
  console.log(`Pengajuan skenario baru ditambahkan: ${addedPengajuan}`);

  // 4. Seed 12 Notifikasi Pengajuan & Revisi (Admin, Operator, Ahmad Fauzi)
  const p002 = seededPengajuanIds.get("PBJ-2026-002");
  const p011 = seededPengajuanIds.get("PBJ-2026-011");
  const p004 = seededPengajuanIds.get("PBJ-2026-004");
  const p009 = seededPengajuanIds.get("PBJ-2026-009");

  type NotifSeed = {
    ref: { id: string; pekerjaanId: string; nama: string; nomer: string } | undefined;
    penerimaUserId: string;
    event: NotifPengajuanEvent;
    judul: string;
    pesan: string;
    isRead: boolean;
    createdAt: Date;
  };

  const notifSeeds: NotifSeed[] = [
    // Admin (4 notif: 2 baru, 2 dibaca)
    {
      ref: p004,
      penerimaUserId: adminUser.id,
      event: "DIAJUKAN",
      judul: "Pengajuan Perubahan Baru",
      pesan: `Rina Lestari mengajukan perubahan pada "${p004?.nama ?? "PBJ-2026-004"}" (PBJ-2026-004).`,
      isRead: false,
      createdAt: daysAgo(0, 7),
    },
    {
      ref: p002,
      penerimaUserId: adminUser.id,
      event: "REVISI_DIKIRIM",
      judul: "Revisi Pengajuan Ditunggu",
      pesan: `Menunggu perbaikan dari Rina Lestari untuk 3 bagian pada PBJ-2026-002.`,
      isRead: false,
      createdAt: daysAgo(0, 9),
    },
    {
      ref: p004,
      penerimaUserId: adminUser.id,
      event: "DIEDIT_ADMIN",
      judul: "Usulan Berhasil Dirapikan",
      pesan: `Anda memperbarui usulan pengajuan pada PBJ-2026-004 sebelum persetujuan.`,
      isRead: true,
      createdAt: daysAgo(0, 8),
    },
    {
      ref: p009,
      penerimaUserId: adminUser.id,
      event: "DIBATALKAN",
      judul: "Ringkasan Penolakan Tersimpan",
      pesan: `Pengajuan PBJ-2026-009 telah ditolak dengan 2 catatan perbaikan field.`,
      isRead: true,
      createdAt: daysAgo(1, 16),
    },
    // Operator utama / Rina (4 notif: 3 baru, 1 dibaca)
    {
      ref: p002,
      penerimaUserId: op1User.id,
      event: "PERLU_REVISI",
      judul: "Pengajuan Perlu Revisi",
      pesan: `Admin meminta revisi pada 3 bagian (Nilai Kontrak, File RAB, CCO) untuk PBJ-2026-002.`,
      isRead: false,
      createdAt: daysAgo(0, 10),
    },
    {
      ref: p004,
      penerimaUserId: op1User.id,
      event: "DIEDIT_ADMIN",
      judul: "Pengajuan Diedit oleh Admin",
      pesan: `Admin Budi Santoso merapikan nomor SPM dan keterangan pada pengajuan PBJ-2026-004.`,
      isRead: false,
      createdAt: daysAgo(0, 8),
    },
    {
      ref: p009,
      penerimaUserId: op1User.id,
      event: "DITOLAK",
      judul: "Pengajuan Ditolak",
      pesan: `Pengajuan PBJ-2026-009 ditolak karena format Nomor SPK tidak sesuai. Anda dapat memperbaiki & mengajukan ulang.`,
      isRead: false,
      createdAt: daysAgo(0, 11),
    },
    {
      ref: p004,
      penerimaUserId: op1User.id,
      event: "DISETUJUI",
      judul: "Pengajuan Disetujui (Contoh Arsip)",
      pesan: `Pengajuan perubahan sebelumnya untuk paket terkait telah disetujui dan diterapkan.`,
      isRead: true,
      createdAt: daysAgo(5, 14),
    },
    // Operator 2 / Ahmad Fauzi (4 notif: 1 baru, 3 dibaca)
    {
      ref: p011,
      penerimaUserId: op2User.id,
      event: "PERLU_REVISI",
      judul: "Pengajuan Perlu Revisi",
      pesan: `Admin meminta revisi No. SP2D dan BPJS Ketenagakerjaan pada PBJ-2026-011.`,
      isRead: false,
      createdAt: daysAgo(1, 15),
    },
    {
      ref: p011,
      penerimaUserId: op2User.id,
      event: "DIEDIT_ADMIN",
      judul: "Catatan Admin Diperbarui",
      pesan: `Admin menambahkan panduan format SP2D pada pengajuan PBJ-2026-011.`,
      isRead: true,
      createdAt: daysAgo(1, 14),
    },
    {
      ref: p011,
      penerimaUserId: op2User.id,
      event: "DITOLAK",
      judul: "Arsip Pengajuan Ditolak",
      pesan: `Contoh notifikasi riwayat pengajuan yang pernah ditolak pada PBJ-2026-011.`,
      isRead: true,
      createdAt: daysAgo(6, 11),
    },
    {
      ref: p011,
      penerimaUserId: op2User.id,
      event: "DISETUJUI",
      judul: "Arsip Pengajuan Disetujui",
      pesan: `Contoh notifikasi riwayat pengajuan yang telah disetujui Admin.`,
      isRead: true,
      createdAt: daysAgo(8, 9),
    },
  ];

  const existingNotif = await db.select().from(notifikasiPengajuan);
  const existingNotifKeys = new Set(
    existingNotif.map(
      (n) => `${n.pengajuanId}::${n.penerimaUserId}::${n.event}::${n.judul}`
    )
  );

  let addedNotif = 0;
  for (const n of notifSeeds) {
    if (!n.ref) continue;
    const key = `${n.ref.id}::${n.penerimaUserId}::${n.event}::${n.judul}`;
    if (existingNotifKeys.has(key)) continue;

    await db.insert(notifikasiPengajuan).values({
      pengajuanId: n.ref.id,
      pekerjaanId: n.ref.pekerjaanId,
      penerimaUserId: n.penerimaUserId,
      event: n.event,
      judul: n.judul,
      pesan: n.pesan,
      isRead: n.isRead,
      readAt: n.isRead ? n.createdAt : null,
      createdAt: n.createdAt,
    });
    existingNotifKeys.add(key);
    addedNotif += 1;
  }
  console.log(`Notifikasi pengajuan baru ditambahkan: ${addedNotif}`);
  console.log("Seed inkremental fitur baru selesai!");
  await pgClient.end();
}

main().catch((err) => {
  console.error("Gagal menjalankan seed fitur baru:", err);
  process.exit(1);
});
