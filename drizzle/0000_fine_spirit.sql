CREATE SCHEMA "better_auth";
--> statement-breakpoint
CREATE TYPE "public"."notif_level" AS ENUM('H7', 'H3', 'H0', 'OVERDUE');--> statement-breakpoint
CREATE TYPE "public"."pekerjaan_status" AS ENUM('DRAFT', 'BERJALAN', 'TERKENDALA', 'SELESAI', 'DIBATALKAN');--> statement-breakpoint
CREATE TABLE "better_auth"."account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "better_auth"."session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"impersonated_by" text,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "better_auth"."user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"role" text,
	"banned" boolean DEFAULT false,
	"ban_reason" text,
	"ban_expires" timestamp,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "better_auth"."verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "instansi" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"kode" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "instansi_nama_unique" UNIQUE("nama")
);
--> statement-breakpoint
CREATE TABLE "notifikasi_masa" (
	"id" uuid PRIMARY KEY NOT NULL,
	"pekerjaan_id" uuid NOT NULL,
	"level" "notif_level" NOT NULL,
	"target_date" date NOT NULL,
	"pesan" text NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"read_at" timestamp with time zone,
	"read_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pekerjaan" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nomer" text NOT NULL,
	"nama_pekerjaan" text NOT NULL,
	"instansi_id" uuid NOT NULL,
	"perusahaan_id" uuid NOT NULL,
	"rab_nominal" numeric(18, 2) DEFAULT '0' NOT NULL,
	"rab_file_name" text,
	"rab_file_url" text,
	"nilai_kontrak" numeric(18, 2) DEFAULT '0' NOT NULL,
	"masa_mulai" date NOT NULL,
	"masa_selesai" date NOT NULL,
	"bobot_progres" numeric(5, 2) DEFAULT '0' NOT NULL,
	"status" "pekerjaan_status" DEFAULT 'BERJALAN' NOT NULL,
	"keterangan" text DEFAULT '' NOT NULL,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "chk_bobot_progres_range" CHECK ("pekerjaan"."bobot_progres" >= 0 AND "pekerjaan"."bobot_progres" <= 100),
	CONSTRAINT "chk_nominal_non_negative" CHECK ("pekerjaan"."rab_nominal" >= 0 AND "pekerjaan"."nilai_kontrak" >= 0),
	CONSTRAINT "chk_masa_range" CHECK ("pekerjaan"."masa_selesai" >= "pekerjaan"."masa_mulai")
);
--> statement-breakpoint
CREATE TABLE "pekerjaan_gambar" (
	"id" uuid PRIMARY KEY NOT NULL,
	"pekerjaan_id" uuid NOT NULL,
	"file_url" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"file_size" integer NOT NULL,
	"caption" text DEFAULT '' NOT NULL,
	"urutan" integer DEFAULT 1 NOT NULL,
	"uploaded_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pekerjaan_riwayat" (
	"id" uuid PRIMARY KEY NOT NULL,
	"pekerjaan_id" uuid NOT NULL,
	"bobot_lama" numeric(5, 2) NOT NULL,
	"bobot_baru" numeric(5, 2) NOT NULL,
	"status_lama" "pekerjaan_status" NOT NULL,
	"status_baru" "pekerjaan_status" NOT NULL,
	"catatan" text DEFAULT '' NOT NULL,
	"changed_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pengaturan" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "perusahaan" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"kontak" text DEFAULT '' NOT NULL,
	"alamat" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "perusahaan_nama_unique" UNIQUE("nama")
);
--> statement-breakpoint
ALTER TABLE "better_auth"."account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "better_auth"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "better_auth"."session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "better_auth"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifikasi_masa" ADD CONSTRAINT "notifikasi_masa_pekerjaan_id_pekerjaan_id_fk" FOREIGN KEY ("pekerjaan_id") REFERENCES "public"."pekerjaan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifikasi_masa" ADD CONSTRAINT "notifikasi_masa_read_by_user_id_fk" FOREIGN KEY ("read_by") REFERENCES "better_auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pekerjaan" ADD CONSTRAINT "pekerjaan_instansi_id_instansi_id_fk" FOREIGN KEY ("instansi_id") REFERENCES "public"."instansi"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pekerjaan" ADD CONSTRAINT "pekerjaan_perusahaan_id_perusahaan_id_fk" FOREIGN KEY ("perusahaan_id") REFERENCES "public"."perusahaan"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pekerjaan" ADD CONSTRAINT "pekerjaan_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "better_auth"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pekerjaan" ADD CONSTRAINT "pekerjaan_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "better_auth"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pekerjaan_gambar" ADD CONSTRAINT "pekerjaan_gambar_pekerjaan_id_pekerjaan_id_fk" FOREIGN KEY ("pekerjaan_id") REFERENCES "public"."pekerjaan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pekerjaan_gambar" ADD CONSTRAINT "pekerjaan_gambar_uploaded_by_user_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "better_auth"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pekerjaan_riwayat" ADD CONSTRAINT "pekerjaan_riwayat_pekerjaan_id_pekerjaan_id_fk" FOREIGN KEY ("pekerjaan_id") REFERENCES "public"."pekerjaan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pekerjaan_riwayat" ADD CONSTRAINT "pekerjaan_riwayat_changed_by_user_id_fk" FOREIGN KEY ("changed_by") REFERENCES "better_auth"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "better_auth"."account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "better_auth"."session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "better_auth"."verification" USING btree ("identifier");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_notifikasi_pekerjaan_level_target" ON "notifikasi_masa" USING btree ("pekerjaan_id","level","target_date");--> statement-breakpoint
CREATE INDEX "idx_notifikasi_unread" ON "notifikasi_masa" USING btree ("is_read","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_pekerjaan_nomer_active" ON "pekerjaan" USING btree ("nomer") WHERE "pekerjaan"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "idx_pekerjaan_status_masa" ON "pekerjaan" USING btree ("status","masa_selesai") WHERE "pekerjaan"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "idx_pekerjaan_instansi" ON "pekerjaan" USING btree ("instansi_id");--> statement-breakpoint
CREATE INDEX "idx_pekerjaan_perusahaan" ON "pekerjaan" USING btree ("perusahaan_id");--> statement-breakpoint
CREATE INDEX "idx_pekerjaan_created_by" ON "pekerjaan" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "idx_pekerjaan_gambar_pkj" ON "pekerjaan_gambar" USING btree ("pekerjaan_id");--> statement-breakpoint
CREATE INDEX "idx_pekerjaan_riwayat_pkj" ON "pekerjaan_riwayat" USING btree ("pekerjaan_id");