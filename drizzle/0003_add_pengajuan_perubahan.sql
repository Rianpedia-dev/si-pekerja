CREATE TYPE "public"."pengajuan_status" AS ENUM('MENUNGGU', 'DISETUJUI', 'DITOLAK', 'DIBATALKAN');--> statement-breakpoint
CREATE TYPE "public"."pengajuan_tipe" AS ENUM('UBAH', 'HAPUS');--> statement-breakpoint
CREATE TABLE "pengajuan_perubahan" (
	"id" uuid PRIMARY KEY NOT NULL,
	"pekerjaan_id" uuid NOT NULL,
	"tipe" "pengajuan_tipe" NOT NULL,
	"status" "pengajuan_status" DEFAULT 'MENUNGGU' NOT NULL,
	"diajukan_oleh" text NOT NULL,
	"alasan_pengajuan" text NOT NULL,
	"data_sebelum" jsonb NOT NULL,
	"data_usulan" jsonb,
	"daftar_perubahan" jsonb NOT NULL,
	"base_updated_at" timestamp with time zone NOT NULL,
	"ditinjau_oleh" text,
	"catatan_admin" text DEFAULT '' NOT NULL,
	"ditinjau_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pengajuan_perubahan" ADD CONSTRAINT "pengajuan_perubahan_pekerjaan_id_pekerjaan_id_fk" FOREIGN KEY ("pekerjaan_id") REFERENCES "public"."pekerjaan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengajuan_perubahan" ADD CONSTRAINT "pengajuan_perubahan_diajukan_oleh_user_id_fk" FOREIGN KEY ("diajukan_oleh") REFERENCES "better_auth"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengajuan_perubahan" ADD CONSTRAINT "pengajuan_perubahan_ditinjau_oleh_user_id_fk" FOREIGN KEY ("ditinjau_oleh") REFERENCES "better_auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_pengajuan_status_created" ON "pengajuan_perubahan" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "idx_pengajuan_pekerjaan" ON "pengajuan_perubahan" USING btree ("pekerjaan_id");--> statement-breakpoint
CREATE INDEX "idx_pengajuan_pengaju" ON "pengajuan_perubahan" USING btree ("diajukan_oleh","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_pengajuan_pending_per_pekerjaan" ON "pengajuan_perubahan" USING btree ("pekerjaan_id") WHERE "pengajuan_perubahan"."status" = 'MENUNGGU';