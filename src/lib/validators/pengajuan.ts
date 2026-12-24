import { z } from "zod";
import { pekerjaanInputSchema } from "@/lib/validators/pekerjaan";

export const ajukanUbahSchema = z.object({
  pekerjaanId: z.string().uuid("Pekerjaan tidak valid."),
  alasanPengajuan: z
    .string()
    .trim()
    .min(5, "Alasan perubahan wajib diisi (min. 5 karakter).")
    .max(1000, "Alasan maksimal 1000 karakter."),
  dataUsulan: pekerjaanInputSchema,
});

export const ajukanHapusSchema = z.object({
  pekerjaanId: z.string().uuid("Pekerjaan tidak valid."),
  alasanPengajuan: z
    .string()
    .trim()
    .min(5, "Alasan hapus wajib diisi (min. 5 karakter).")
    .max(1000, "Alasan maksimal 1000 karakter."),
});

export const setujuiPengajuanSchema = z.object({
  id: z.string().uuid(),
  catatanAdmin: z.string().trim().max(1000).optional().default(""),
});

export const catatanRevisiFieldSchema = z
  .record(z.string(), z.string().trim().max(500))
  .optional()
  .default({});

export const tolakPengajuanSchema = z.object({
  id: z.string().uuid(),
  catatanAdmin: z
    .string()
    .trim()
    .min(3, "Catatan penolakan wajib diisi (min. 3 karakter).")
    .max(1000, "Catatan maksimal 1000 karakter."),
  catatanRevisiField: catatanRevisiFieldSchema,
});

export const mintaRevisiPengajuanSchema = z.object({
  id: z.string().uuid(),
  catatanAdmin: z
    .string()
    .trim()
    .min(3, "Catatan revisi wajib diisi (min. 3 karakter).")
    .max(1000, "Catatan maksimal 1000 karakter."),
  catatanRevisiField: catatanRevisiFieldSchema,
});

export const adminUpdatePengajuanSchema = z.object({
  id: z.string().uuid(),
  dataUsulan: pekerjaanInputSchema,
  catatanAdmin: z.string().trim().max(1000).optional().default(""),
});

export const resubmitRevisiPengajuanSchema = z.object({
  id: z.string().uuid(),
  alasanPengajuan: z
    .string()
    .trim()
    .min(5, "Catatan revisi/alasan wajib diisi (min. 5 karakter).")
    .max(1000, "Alasan maksimal 1000 karakter."),
  dataUsulan: pekerjaanInputSchema,
});

export const batalkanPengajuanSchema = z.object({
  id: z.string().uuid(),
});
