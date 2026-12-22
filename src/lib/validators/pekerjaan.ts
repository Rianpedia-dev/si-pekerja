import { z } from "zod";

export const pekerjaanGambarInputSchema = z.object({
  id: z.string().optional(),
  fileUrl: z.string().min(1),
  fileName: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(120),
  fileSize: z.number().int().nonnegative(),
  caption: z.string().max(300).default(""),
  urutan: z.number().int().positive().optional(),
});

export const pekerjaanInputSchema = z
  .object({
    kategori: z
      .enum(["PENGADAAN_BARANG_JASA", "REHAB_RENOVASI"])
      .default("PENGADAAN_BARANG_JASA"),
    nomer: z
      .string()
      .trim()
      .min(2, "Nomer wajib diisi (min. 2 karakter)")
      .max(64, "Maksimal 64 karakter"),
    namaPekerjaan: z
      .string()
      .trim()
      .min(3, "Nama pekerjaan minimal 3 karakter")
      .max(255, "Maksimal 255 karakter"),
    instansiId: z.string().uuid("Pilih instansi yang valid"),
    perusahaanId: z.string().uuid("Pilih perusahaan yang valid"),
    nomorSpk: z.string().trim().max(100, "Maksimal 100 karakter").nullable().optional(),
    rabNominal: z.number().min(0, "RAB tidak boleh negatif"),
    rabFileName: z.string().max(255).nullable().optional(),
    rabFileUrl: z.string().nullable().optional(),
    dokumentasiFileName: z.string().max(255).nullable().optional(),
    dokumentasiFileUrl: z.string().nullable().optional(),
    nilaiKontrak: z.number().min(0, "Nilai tidak boleh negatif"),
    masaMulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal mulai YYYY-MM-DD"),
    masaSelesai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal selesai YYYY-MM-DD"),
    bobotProgres: z
      .number()
      .min(0, "Bobot minimal 0%")
      .max(100, "Bobot maksimal 100%"),
    status: z.enum([
      "DRAFT",
      "BERJALAN",
      "TERKENDALA",
      "SELESAI",
      "DIBATALKAN",
    ]),
    keterangan: z.string().max(1000).optional().default(""),
    catatanPerubahan: z.string().max(500).optional().default(""),
    gambar: z.array(pekerjaanGambarInputSchema).max(10, "Maksimal 10 foto").default([]),
  })
  .refine((data) => data.masaSelesai >= data.masaMulai, {
    message: "Masa selesai harus sama atau setelah masa mulai",
    path: ["masaSelesai"],
  });

export type ValidatedPekerjaanInput = z.infer<typeof pekerjaanInputSchema>;

export const quickProgresSchema = z.object({
  pekerjaanId: z.string().uuid(),
  bobotBaru: z.number().min(0).max(100),
  statusBaru: z.enum([
    "DRAFT",
    "BERJALAN",
    "TERKENDALA",
    "SELESAI",
    "DIBATALKAN",
  ]),
  catatan: z.string().max(500).optional().default(""),
});

export const pengaturanSchema = z
  .object({
    thresholdPeringatan: z.number().int().min(2).max(60),
    thresholdKritis: z.number().int().min(1).max(30),
    highlightBarisKritis: z.boolean(),
    kopNamaInstansi: z.string().trim().min(2).max(200),
    kopSubjudul: z.string().trim().min(2).max(200),
    kopAlamat: z.string().trim().max(300),
    kopKota: z.string().trim().max(100),
    kopNamaPejabat: z.string().trim().max(150),
    kopJabatanPejabat: z.string().trim().max(150),
    kopNipPejabat: z.string().trim().max(100),
    prefixNomorOtomatis: z.string().trim().min(1).max(32),
    prefixNomorPbj: z.string().trim().min(1).max(32).optional(),
    prefixNomorRehab: z.string().trim().min(1).max(32).optional(),
  })
  .refine((d) => d.thresholdKritis < d.thresholdPeringatan, {
    message: "Threshold Kritis harus lebih kecil dari Threshold Peringatan",
    path: ["thresholdKritis"],
  });
