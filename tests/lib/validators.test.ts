import { describe, expect, it } from "vitest";
import {
  pekerjaanInputSchema,
  pengaturanSchema,
  quickProgresSchema,
} from "@/lib/validators/pekerjaan";

const validUuid1 = "019535d9-3df7-79fb-b466-fa907fa17f9e";
const validUuid2 = "019535d9-3df7-79fb-b466-fa907fa17f9f";

describe("Zod validators", () => {
  it("validates a complete 10-column pekerjaan payload", () => {
    const res = pekerjaanInputSchema.safeParse({
      kategori: "REHAB_RENOVASI",
      nomer: "RHN-2026-001",
      namaPekerjaan: "Rehabilitasi Gedung Sekolah",
      instansiId: validUuid1,
      perusahaanId: validUuid2,
      nomorSpk: "SPK/024/DPUPR/2026",
      jaminanPelaksanaanFileName: "jp.pdf",
      jaminanPelaksanaanFileUrl: "/api/files/dokumentasi/jp.pdf",
      jaminanPemeliharaanFileName: "jpem.pdf",
      jaminanPemeliharaanFileUrl: "/api/files/dokumentasi/jpem.pdf",
      noSpm: "SPM/001/2026",
      noSp2d: "SP2D/001/2026",
      bpjsKetenagakerjaanFileName: "bpjstk.pdf",
      bpjsKetenagakerjaanFileUrl: "/api/files/dokumentasi/bpjstk.pdf",
      dokumenKelengkapan: [
        {
          jenis: "LAPORAN",
          fileUrl: "/api/files/kelengkapan/laporan.pdf",
          fileName: "laporan.pdf",
          mimeType: "application/pdf",
          fileSize: 2048,
        },
      ],
      rabNominal: 500_000_000,
      rabFileName: "rab.pdf",
      rabFileUrl: "/api/files/rab/rab.pdf",
      dokumentasiFileName: "bast.pdf",
      dokumentasiFileUrl: "/api/files/dokumentasi/bast.pdf",
      nilaiKontrak: 485_000_000,
      masaMulai: "2026-01-01",
      masaSelesai: "2026-06-30",
      bobotProgres: 65.5,
      status: "BERJALAN",
      keterangan: "Berjalan lancar",
      gambar: [
        {
          fileUrl: "/api/files/images/test.jpg",
          fileName: "foto1.jpg",
          mimeType: "image/jpeg",
          fileSize: 102400,
          caption: "Tahap 1",
        },
      ],
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.kategori).toBe("REHAB_RENOVASI");
      expect(res.data.jaminanPelaksanaanFileName).toBe("jp.pdf");
      expect(res.data.jaminanPemeliharaanFileName).toBe("jpem.pdf");
      expect(res.data.noSpm).toBe("SPM/001/2026");
      expect(res.data.noSp2d).toBe("SP2D/001/2026");
      expect(res.data.bpjsKetenagakerjaanFileName).toBe("bpjstk.pdf");
      expect(res.data.dokumenKelengkapan).toHaveLength(1);
    }

    const badKategori = pekerjaanInputSchema.safeParse({
      kategori: "INVALID",
      nomer: "PKJ-2026-001",
      namaPekerjaan: "Uji Kategori",
      instansiId: validUuid1,
      perusahaanId: validUuid2,
      rabNominal: 1000,
      nilaiKontrak: 1000,
      masaMulai: "2026-01-01",
      masaSelesai: "2026-06-30",
      bobotProgres: 50,
      status: "BERJALAN",
    });
    expect(badKategori.success).toBe(false);
  });

  it("rejects invalid dates, out-of-range bobot, negative money, and allows unlimited images and dokumentasi", () => {
    const badDate = pekerjaanInputSchema.safeParse({
      nomer: "PKJ-2026-001",
      namaPekerjaan: "Proyek Uji",
      instansiId: validUuid1,
      perusahaanId: validUuid2,
      rabNominal: 1000,
      nilaiKontrak: 1000,
      masaMulai: "2026-06-30",
      masaSelesai: "2026-06-01",
      bobotProgres: 50,
      status: "BERJALAN",
    });
    expect(badDate.success).toBe(false);

    const badBobot = pekerjaanInputSchema.safeParse({
      nomer: "PKJ-2026-001",
      namaPekerjaan: "Proyek Uji",
      instansiId: validUuid1,
      perusahaanId: validUuid2,
      rabNominal: -10,
      nilaiKontrak: 1000,
      masaMulai: "2026-06-01",
      masaSelesai: "2026-06-30",
      bobotProgres: 105,
      status: "BERJALAN",
    });
    expect(badBobot.success).toBe(false);

    const manyFiles = pekerjaanInputSchema.safeParse({
      nomer: "PKJ-2026-001",
      namaPekerjaan: "Proyek Uji",
      instansiId: validUuid1,
      perusahaanId: validUuid2,
      rabNominal: 1000,
      nilaiKontrak: 1000,
      masaMulai: "2026-06-01",
      masaSelesai: "2026-06-30",
      bobotProgres: 50,
      status: "BERJALAN",
      gambar: Array.from({ length: 25 }, (_, i) => ({
        fileUrl: `/api/files/images/${i}.jpg`,
        fileName: `${i}.jpg`,
        mimeType: "image/jpeg",
        fileSize: 1000,
        caption: "",
      })),
      dokumentasi: Array.from({ length: 15 }, (_, i) => ({
        fileUrl: `/api/files/dokumentasi/${i}.pdf`,
        fileName: `doc-${i}.pdf`,
        mimeType: "application/pdf",
        fileSize: 2048,
      })),
    });
    expect(manyFiles.success).toBe(true);
    if (manyFiles.success) {
      expect(manyFiles.data.gambar).toHaveLength(25);
      expect(manyFiles.data.dokumentasi).toHaveLength(15);
    }
  });

  it("validates quick progress updates", () => {
    expect(
      quickProgresSchema.safeParse({
        pekerjaanId: validUuid1,
        bobotBaru: 100,
        statusBaru: "SELESAI",
        catatan: "Tuntas",
      }).success
    ).toBe(true);

    expect(
      quickProgresSchema.safeParse({
        pekerjaanId: "not-a-uuid",
        bobotBaru: 50,
        statusBaru: "BERJALAN",
      }).success
    ).toBe(false);
  });

  it("ensures thresholdKritis < thresholdPeringatan in pengaturanSchema", () => {
    const base = {
      thresholdPeringatan: 7,
      thresholdKritis: 3,
      highlightBarisKritis: true,
      kopNamaInstansi: "Dinas PU",
      kopSubjudul: "Laporan",
      kopAlamat: "Jl. Merdeka",
      kopKota: "Jakarta",
      kopNamaPejabat: "Budi",
      kopJabatanPejabat: "Kepala",
      kopNipPejabat: "123",
      prefixNomorOtomatis: "PKJ-2026-",
    };
    expect(pengaturanSchema.safeParse(base).success).toBe(true);
    expect(
      pengaturanSchema.safeParse({ ...base, thresholdKritis: 7 }).success
    ).toBe(false);
  });
});
