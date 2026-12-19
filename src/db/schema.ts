import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user as authUser } from "./auth-schema";
import { generateUuidV7 } from "@/lib/uuid";
import type { PengaturanSistem } from "@/types/domain";

export const pekerjaanStatusEnum = pgEnum("pekerjaan_status", [
  "DRAFT",
  "BERJALAN",
  "TERKENDALA",
  "SELESAI",
  "DIBATALKAN",
]);

export const notifLevelEnum = pgEnum("notif_level", [
  "H7",
  "H3",
  "H0",
  "OVERDUE",
]);

export const instansi = pgTable("instansi", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => generateUuidV7()),
  nama: text("nama").notNull().unique(),
  kode: text("kode").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const perusahaan = pgTable("perusahaan", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => generateUuidV7()),
  nama: text("nama").notNull().unique(),
  kontak: text("kontak").default("").notNull(),
  alamat: text("alamat").default("").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const pekerjaan = pgTable(
  "pekerjaan",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => generateUuidV7()),
    nomer: text("nomer").notNull(),
    namaPekerjaan: text("nama_pekerjaan").notNull(),
    instansiId: uuid("instansi_id")
      .notNull()
      .references(() => instansi.id, { onDelete: "restrict" }),
    perusahaanId: uuid("perusahaan_id")
      .notNull()
      .references(() => perusahaan.id, { onDelete: "restrict" }),
    rabNominal: numeric("rab_nominal", { precision: 18, scale: 2 })
      .default("0")
      .notNull(),
    rabFileName: text("rab_file_name"),
    rabFileUrl: text("rab_file_url"),
    nilaiKontrak: numeric("nilai_kontrak", { precision: 18, scale: 2 })
      .default("0")
      .notNull(),
    masaMulai: date("masa_mulai").notNull(),
    masaSelesai: date("masa_selesai").notNull(),
    bobotProgres: numeric("bobot_progres", { precision: 5, scale: 2 })
      .default("0")
      .notNull(),
    status: pekerjaanStatusEnum("status").default("BERJALAN").notNull(),
    keterangan: text("keterangan").default("").notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => authUser.id, { onDelete: "restrict" }),
    updatedBy: text("updated_by")
      .notNull()
      .references(() => authUser.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("uq_pekerjaan_nomer_active")
      .on(table.nomer)
      .where(sql`${table.deletedAt} IS NULL`),
    index("idx_pekerjaan_status_masa")
      .on(table.status, table.masaSelesai)
      .where(sql`${table.deletedAt} IS NULL`),
    index("idx_pekerjaan_instansi").on(table.instansiId),
    index("idx_pekerjaan_perusahaan").on(table.perusahaanId),
    index("idx_pekerjaan_created_by").on(table.createdBy),
    check(
      "chk_bobot_progres_range",
      sql`${table.bobotProgres} >= 0 AND ${table.bobotProgres} <= 100`
    ),
    check(
      "chk_nominal_non_negative",
      sql`${table.rabNominal} >= 0 AND ${table.nilaiKontrak} >= 0`
    ),
    check(
      "chk_masa_range",
      sql`${table.masaSelesai} >= ${table.masaMulai}`
    ),
  ]
);

export const pekerjaanGambar = pgTable(
  "pekerjaan_gambar",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => generateUuidV7()),
    pekerjaanId: uuid("pekerjaan_id")
      .notNull()
      .references(() => pekerjaan.id, { onDelete: "cascade" }),
    fileUrl: text("file_url").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: integer("file_size").notNull(),
    caption: text("caption").default("").notNull(),
    urutan: integer("urutan").default(1).notNull(),
    uploadedBy: text("uploaded_by")
      .notNull()
      .references(() => authUser.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("idx_pekerjaan_gambar_pkj").on(table.pekerjaanId)]
);

export const pekerjaanRiwayat = pgTable(
  "pekerjaan_riwayat",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => generateUuidV7()),
    pekerjaanId: uuid("pekerjaan_id")
      .notNull()
      .references(() => pekerjaan.id, { onDelete: "cascade" }),
    bobotLama: numeric("bobot_lama", { precision: 5, scale: 2 }).notNull(),
    bobotBaru: numeric("bobot_baru", { precision: 5, scale: 2 }).notNull(),
    statusLama: pekerjaanStatusEnum("status_lama").notNull(),
    statusBaru: pekerjaanStatusEnum("status_baru").notNull(),
    catatan: text("catatan").default("").notNull(),
    changedBy: text("changed_by")
      .notNull()
      .references(() => authUser.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("idx_pekerjaan_riwayat_pkj").on(table.pekerjaanId)]
);

export const notifikasiMasa = pgTable(
  "notifikasi_masa",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => generateUuidV7()),
    pekerjaanId: uuid("pekerjaan_id")
      .notNull()
      .references(() => pekerjaan.id, { onDelete: "cascade" }),
    level: notifLevelEnum("level").notNull(),
    targetDate: date("target_date").notNull(),
    pesan: text("pesan").notNull(),
    isRead: boolean("is_read").default(false).notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    readBy: text("read_by").references(() => authUser.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("uq_notifikasi_pekerjaan_level_target").on(
      table.pekerjaanId,
      table.level,
      table.targetDate
    ),
    index("idx_notifikasi_unread").on(table.isRead, table.createdAt),
  ]
);

export const pengaturan = pgTable("pengaturan", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<PengaturanSistem>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Relations
export const instansiRelations = relations(instansi, ({ many }) => ({
  pekerjaan: many(pekerjaan),
}));

export const perusahaanRelations = relations(perusahaan, ({ many }) => ({
  pekerjaan: many(pekerjaan),
}));

export const pekerjaanRelations = relations(pekerjaan, ({ one, many }) => ({
  instansi: one(instansi, {
    fields: [pekerjaan.instansiId],
    references: [instansi.id],
  }),
  perusahaan: one(perusahaan, {
    fields: [pekerjaan.perusahaanId],
    references: [perusahaan.id],
  }),
  creator: one(authUser, {
    fields: [pekerjaan.createdBy],
    references: [authUser.id],
  }),
  gambar: many(pekerjaanGambar),
  riwayat: many(pekerjaanRiwayat),
  notifikasi: many(notifikasiMasa),
}));

export const pekerjaanGambarRelations = relations(
  pekerjaanGambar,
  ({ one }) => ({
    pekerjaan: one(pekerjaan, {
      fields: [pekerjaanGambar.pekerjaanId],
      references: [pekerjaan.id],
    }),
  })
);

export const pekerjaanRiwayatRelations = relations(
  pekerjaanRiwayat,
  ({ one }) => ({
    pekerjaan: one(pekerjaan, {
      fields: [pekerjaanRiwayat.pekerjaanId],
      references: [pekerjaan.id],
    }),
  })
);

export const notifikasiMasaRelations = relations(
  notifikasiMasa,
  ({ one }) => ({
    pekerjaan: one(pekerjaan, {
      fields: [notifikasiMasa.pekerjaanId],
      references: [pekerjaan.id],
    }),
  })
);
