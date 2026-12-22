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

  it("rejects invalid dates, out-of-range bobot, negative money, and >10 images", () => {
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

    const tooManyImages = pekerjaanInputSchema.safeParse({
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
      gambar: Array.from({ length: 11 }, (_, i) => ({
        fileUrl: `/api/files/images/${i}.jpg`,
        fileName: `${i}.jpg`,
        mimeType: "image/jpeg",
        fileSize: 1000,
        caption: "",
      })),
    });
    expect(tooManyImages.success).toBe(false);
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
