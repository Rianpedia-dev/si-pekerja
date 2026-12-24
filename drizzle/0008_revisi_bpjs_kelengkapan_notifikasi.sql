-- Migrasi 0008: Dokumen Kelengkapan (Laporan/Shop Drawing/As Built Drawing/CCO),
-- status PERLU_REVISI + kolom revisi/edit admin pada pengajuan_perubahan,
-- serta tabel notifikasi_pengajuan untuk Admin & Pengaju.
-- Catatan: Kolom legacy bpjs, bpjs_file_name, bpjs_file_url dibiarkan nonaktif di DB agar data lama tetap aman.

DO $$ BEGIN
  CREATE TYPE "public"."dokumen_kelengkapan_jenis" AS ENUM (
    'LAPORAN',
    'SHOP_DRAWING',
    'AS_BUILT_DRAWING',
    'CCO'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "public"."pekerjaan_dokumen_kelengkapan" (
  "id" uuid PRIMARY KEY NOT NULL,
  "pekerjaan_id" uuid NOT NULL REFERENCES "public"."pekerjaan"("id") ON DELETE CASCADE,
  "jenis" "public"."dokumen_kelengkapan_jenis" NOT NULL,
  "file_url" text NOT NULL,
  "file_name" text NOT NULL,
  "mime_type" text NOT NULL,
  "file_size" integer NOT NULL,
  "urutan" integer DEFAULT 1 NOT NULL,
  "uploaded_by" text NOT NULL REFERENCES "better_auth"."user"("id") ON DELETE RESTRICT,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_dok_kelengkapan_pkj_jenis"
  ON "public"."pekerjaan_dokumen_kelengkapan" ("pekerjaan_id", "jenis");

ALTER TYPE "public"."pengajuan_status" ADD VALUE IF NOT EXISTS 'PERLU_REVISI';

ALTER TABLE "public"."pengajuan_perubahan"
  ADD COLUMN IF NOT EXISTS "catatan_revisi_field" jsonb DEFAULT '{}'::jsonb NOT NULL,
  ADD COLUMN IF NOT EXISTS "diedit_oleh_admin" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "admin_edited_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "admin_edited_by" text REFERENCES "better_auth"."user"("id") ON DELETE SET NULL;

DROP INDEX IF EXISTS "public"."uq_pengajuan_pending_per_pekerjaan";
CREATE UNIQUE INDEX IF NOT EXISTS "uq_pengajuan_pending_per_pekerjaan"
  ON "public"."pengajuan_perubahan" ("pekerjaan_id")
  WHERE "status" IN ('MENUNGGU', 'PERLU_REVISI');

DO $$ BEGIN
  CREATE TYPE "public"."notif_pengajuan_event" AS ENUM (
    'DIAJUKAN',
    'DIEDIT_ADMIN',
    'PERLU_REVISI',
    'REVISI_DIKIRIM',
    'DISETUJUI',
    'DITOLAK',
    'DIBATALKAN'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "public"."notifikasi_pengajuan" (
  "id" uuid PRIMARY KEY NOT NULL,
  "pengajuan_id" uuid NOT NULL REFERENCES "public"."pengajuan_perubahan"("id") ON DELETE CASCADE,
  "pekerjaan_id" uuid NOT NULL REFERENCES "public"."pekerjaan"("id") ON DELETE CASCADE,
  "penerima_user_id" text NOT NULL REFERENCES "better_auth"."user"("id") ON DELETE CASCADE,
  "event" "public"."notif_pengajuan_event" NOT NULL,
  "judul" text NOT NULL,
  "pesan" text NOT NULL,
  "is_read" boolean DEFAULT false NOT NULL,
  "read_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_notif_pengajuan_penerima"
  ON "public"."notifikasi_pengajuan" ("penerima_user_id", "is_read", "created_at" DESC);
