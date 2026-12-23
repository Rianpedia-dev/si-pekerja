CREATE TABLE "pekerjaan_dokumentasi" (
	"id" uuid PRIMARY KEY NOT NULL,
	"pekerjaan_id" uuid NOT NULL,
	"file_url" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"file_size" integer NOT NULL,
	"urutan" integer DEFAULT 1 NOT NULL,
	"uploaded_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pekerjaan_dokumentasi" ADD CONSTRAINT "pekerjaan_dokumentasi_pekerjaan_id_pekerjaan_id_fk" FOREIGN KEY ("pekerjaan_id") REFERENCES "public"."pekerjaan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pekerjaan_dokumentasi" ADD CONSTRAINT "pekerjaan_dokumentasi_uploaded_by_user_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "better_auth"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_pekerjaan_dokumentasi_pkj" ON "pekerjaan_dokumentasi" USING btree ("pekerjaan_id");--> statement-breakpoint
INSERT INTO "pekerjaan_dokumentasi" (
	"id",
	"pekerjaan_id",
	"file_url",
	"file_name",
	"mime_type",
	"file_size",
	"urutan",
	"uploaded_by",
	"created_at"
)
SELECT
	gen_random_uuid(),
	p."id",
	p."dokumentasi_file_url",
	COALESCE(NULLIF(p."dokumentasi_file_name", ''), 'dokumentasi'),
	'application/octet-stream',
	0,
	1,
	p."created_by",
	COALESCE(p."updated_at", p."created_at", now())
FROM "pekerjaan" p
WHERE p."dokumentasi_file_url" IS NOT NULL
	AND p."dokumentasi_file_url" <> ''
	AND NOT EXISTS (
		SELECT 1
		FROM "pekerjaan_dokumentasi" d
		WHERE d."pekerjaan_id" = p."id"
			AND d."file_url" = p."dokumentasi_file_url"
	);
