import { describe, expect, it } from "vitest";
import { diffPekerjaan, summarizeDaftarPerubahan } from "@/lib/diff-pekerjaan";
import type { PekerjaanInput } from "@/types/domain";

const instansiA = "11111111-1111-4111-8111-111111111111";
const instansiB = "22222222-2222-4222-8222-222222222222";
const perusahaanA = "33333333-3333-4333-8333-333333333333";

function base(overrides: Partial<PekerjaanInput> = {}): PekerjaanInput {
  return {
    kategori: "PENGADAAN_BARANG_JASA",
    nomer: "PBJ-2026-001",
    namaPekerjaan: "Pengadaan Server",
    instansiId: instansiA,
    perusahaanId: perusahaanA,
    nomorSpk: "",
    rabNominal: 500_000_000,
    rabFileName: null,
    rabFileUrl: null,
    dokumentasiFileName: null,
    dokumentasiFileUrl: null,
    nilaiKontrak: 500_000_000,
    masaMulai: "2026-12-01",
    masaSelesai: "2026-12-19",
    bobotProgres: 55,
    status: "BERJALAN",
    keterangan: "",
    gambar: [],
    ...overrides,
  };
}

const lookups = {
  instansiName: (id: string) => (id === instansiA ? "Dinas PU" : id === instansiB ? "Dinas Pendidikan" : id),
  perusahaanName: (id: string) => (id === perusahaanA ? "PT Jaya" : id),
};

describe("diffPekerjaan", () => {
  it("menganggap angka dan teks kosong yang setara sebagai tidak berubah", () => {
    const diff = diffPekerjaan(
      base(),
      base({
        rabNominal: 500_000_000.001,
        bobotProgres: 55,
        nomorSpk: null,
        keterangan: "   ",
      }),
      lookups
    );
    expect(diff.hasChanges).toBe(false);
    expect(diff.summary).toBe("Tidak ada perubahan");
  });

  it("memformat nominal, persen, tanggal, relasi, kategori, dan status", () => {
    const diff = diffPekerjaan(
      base(),
      base({
        kategori: "REHAB_RENOVASI",
        instansiId: instansiB,
        nilaiKontrak: 750_000_000,
        bobotProgres: 55,
        masaSelesai: "2026-12-19",
        status: "TERKENDALA",
      }),
      lookups
    );

    const byField = Object.fromEntries(diff.fields.map((item) => [item.field, item]));
    expect(byField.kategori.sesudah).toBe("Rehab & Renovasi");
    expect(byField.instansiId.sesudah).toBe("Dinas Pendidikan");
    expect(byField.instansiId.sebelum).toBe("Dinas PU");
    expect(byField.nilaiKontrak.sesudah).toContain("750");
    expect(byField.status.sesudah).toBe("Terkendala");
    expect(byField.masaSelesai).toBeUndefined();
    expect(diff.allFields.find((item) => item.field === "masaSelesai")?.sesudah).toMatch(/19 Des 2026/);
    expect(diff.allFields.find((item) => item.field === "bobotProgres")?.sesudah).toBe("55,0%");
  });

  it("mendeteksi file, foto baru, foto dihapus, dan caption", () => {
    const diff = diffPekerjaan(
      base({
        rabFileName: "rab-lama.pdf",
        rabFileUrl: "/files/rab-lama.pdf",
        gambar: [
          {
            id: "g1",
            fileUrl: "/foto/lama.jpg",
            fileName: "lama.jpg",
            mimeType: "image/jpeg",
            fileSize: 10,
            caption: "awal",
            urutan: 1,
            uploadedBy: "op",
            createdAt: "2026-12-01T00:00:00.000Z",
          },
          {
            id: "g2",
            fileUrl: "/foto/hapus.jpg",
            fileName: "hapus.jpg",
            mimeType: "image/jpeg",
            fileSize: 10,
            caption: "",
            urutan: 2,
            uploadedBy: "op",
            createdAt: "2026-12-01T00:00:00.000Z",
          },
        ],
      }),
      base({
        rabFileName: "rab-baru.pdf",
        rabFileUrl: "/files/rab-baru.pdf",
        gambar: [
          {
            id: "g1",
            fileUrl: "/foto/lama.jpg",
            fileName: "lama.jpg",
            mimeType: "image/jpeg",
            fileSize: 10,
            caption: "revisi",
            urutan: 1,
            uploadedBy: "op",
            createdAt: "2026-12-01T00:00:00.000Z",
          },
          {
            id: "g3",
            fileUrl: "/foto/baru.jpg",
            fileName: "baru.jpg",
            mimeType: "image/jpeg",
            fileSize: 12,
            caption: "progres",
            urutan: 2,
            uploadedBy: "op",
            createdAt: "2026-12-02T00:00:00.000Z",
          },
        ],
      }),
      lookups
    );

    const file = diff.fields.find((item) => item.field === "rabFileName");
    expect(file?.sebelumUrl).toBe("/files/rab-lama.pdf");
    expect(file?.sesudah).toBe("rab-baru.pdf");
    expect(diff.gambar.added.map((item) => item.fileName)).toEqual(["baru.jpg"]);
    expect(diff.gambar.removed.map((item) => item.fileName)).toEqual(["hapus.jpg"]);
    expect(diff.gambar.captionChanged[0]?.sebelum).toBe("awal");
    expect(diff.gambar.captionChanged[0]?.sesudah).toBe("revisi");
    expect(diff.summary).toContain("+1 Foto");
    expect(diff.summary).toContain("-1 Foto");
    expect(summarizeDaftarPerubahan(diff.fields)).toBe(diff.summary);
  });

  it("mendeteksi penambahan dan penghapusan banyak file dokumentasi", () => {
    const diff = diffPekerjaan(
      base({
        dokumentasi: [
          {
            id: "d1",
            fileUrl: "/api/files/dokumentasi/lama.pdf",
            fileName: "lama.pdf",
            mimeType: "application/pdf",
            fileSize: 1024,
            urutan: 1,
            uploadedBy: "op",
            createdAt: "2026-12-01T00:00:00.000Z",
          },
        ],
      }),
      base({
        dokumentasi: [
          {
            id: "d2",
            fileUrl: "/api/files/dokumentasi/baru1.pdf",
            fileName: "baru1.pdf",
            mimeType: "application/pdf",
            fileSize: 2048,
            urutan: 1,
            uploadedBy: "op",
            createdAt: "2026-12-02T00:00:00.000Z",
          },
          {
            id: "d3",
            fileUrl: "/api/files/dokumentasi/baru2.docx",
            fileName: "baru2.docx",
            mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            fileSize: 4096,
            urutan: 2,
            uploadedBy: "op",
            createdAt: "2026-12-02T00:00:00.000Z",
          },
        ],
      }),
      lookups
    );

    expect(diff.dokumentasi.added.map((d) => d.fileName)).toEqual([
      "baru1.pdf",
      "baru2.docx",
    ]);
    expect(diff.dokumentasi.removed.map((d) => d.fileName)).toEqual([
      "lama.pdf",
    ]);
    expect(diff.summary).toContain("+2 Foto Pekerjaan");
    expect(diff.summary).toContain("-1 Foto Pekerjaan");
  });

  it("mendeteksi perubahan jaminan, no spm, no sp2d, bpjs ketenagakerjaan, dan dokumen kelengkapan", () => {
    const diff = diffPekerjaan(
      base(),
      base({
        jaminanPelaksanaanFileName: "jp.pdf",
        jaminanPelaksanaanFileUrl: "/api/files/dokumentasi/jp.pdf",
        jaminanPemeliharaanFileName: "jpem.pdf",
        jaminanPemeliharaanFileUrl: "/api/files/dokumentasi/jpem.pdf",
        noSpm: "SPM-01",
        noSp2d: "SP2D-01",
        bpjsKetenagakerjaanFileName: "bpjstk.pdf",
        bpjsKetenagakerjaanFileUrl: "/api/files/dokumentasi/bpjstk.pdf",
        dokumenKelengkapan: [
          {
            id: "k1",
            jenis: "LAPORAN",
            fileUrl: "/api/files/kelengkapan/lap.pdf",
            fileName: "lap.pdf",
            mimeType: "application/pdf",
            fileSize: 100,
            urutan: 1,
            uploadedBy: "op",
            createdAt: "2026-12-01T00:00:00.000Z",
          },
        ],
      }),
      lookups
    );
    const fields = diff.fields.map((f) => f.field);
    expect(fields).toContain("jaminanPelaksanaan");
    expect(fields).toContain("jaminanPemeliharaan");
    expect(fields).not.toContain("bpjs");
    expect(fields).toContain("noSpm");
    expect(fields).toContain("noSp2d");
    expect(fields).toContain("bpjsKetenagakerjaan");
    expect(fields).toContain("kelengkapan_LAPORAN");
  });
});
