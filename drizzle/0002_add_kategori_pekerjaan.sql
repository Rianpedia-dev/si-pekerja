CREATE TYPE "public"."pekerjaan_kategori" AS ENUM('PENGADAAN_BARANG_JASA', 'REHAB_RENOVASI');--> statement-breakpoint
ALTER TABLE "pekerjaan" ADD COLUMN "kategori" "pekerjaan_kategori" DEFAULT 'PENGADAAN_BARANG_JASA' NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_pekerjaan_kategori_status_masa" ON "pekerjaan" USING btree ("kategori","status","masa_selesai") WHERE "pekerjaan"."deleted_at" IS NULL;--> statement-breakpoint
UPDATE "pekerjaan"
SET "kategori" = 'REHAB_RENOVASI'
WHERE lower("nama_pekerjaan") ~ '(rehab|rehabilitasi|renovasi|pemeliharaan|perbaikan gedung)';