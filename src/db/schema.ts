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
import type {
  PengajuanFieldDiff,
  PengaturanSistem,
  PekerjaanInput,
} from "@/types/domain";

export const pekerjaanKategoriEnum = pgEnum("pekerjaan_kategori", [
  "PENGADAAN_BARANG_JASA",
  "REHAB_RENOVASI",
]);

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

export const pengajuanTipeEnum = pgEnum("pengajuan_tipe", ["UBAH", "HAPUS"]);

export const pengajuanStatusEnum = pgEnum("pengajuan_status", [
  "MENUNGGU",
  "PERLU_REVISI",
  "DISETUJUI",
  "DITOLAK",
  "DIBATALKAN",
]);

export const dokumenKelengkapanJenisEnum = pgEnum(
  "dokumen_kelengkapan_jenis",
  ["LAPORAN", "SHOP_DRAWING", "AS_BUILT_DRAWING", "CCO"]
);

export const notifPengajuanEventEnum = pgEnum("notif_pengajuan_event", [
  "DIAJUKAN",
  "DIEDIT_ADMIN",
  "PERLU_REVISI",
  "REVISI_DIKIRIM",
  "DISETUJUI",
  "DITOLAK",
  "DIBATALKAN",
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
    kategori: pekerjaanKategoriEnum("kategori")
      .default("PENGADAAN_BARANG_JASA")
      .notNull(),
    nomer: text("nomer").notNull(),
    namaPekerjaan: text("nama_pekerjaan").notNull(),
    instansiId: uuid("instansi_id")
      .notNull()
      .references(() => instansi.id, { onDelete: "restrict" }),
    perusahaanId: uuid("perusahaan_id")
      .notNull()
      .references(() => perusahaan.id, { onDelete: "restrict" }),
    nomorSpk: text("nomor_spk"),
    jaminanPelaksanaan: text("jaminan_pelaksanaan"),
    jaminanPelaksanaanFileName: text("jaminan_pelaksanaan_file_name"),
    jaminanPelaksanaanFileUrl: text("jaminan_pelaksanaan_file_url"),
    jaminanPemeliharaan: text("jaminan_pemeliharaan"),
    jaminanPemeliharaanFileName: text("jaminan_pemeliharaan_file_name"),
    jaminanPemeliharaanFileUrl: text("jaminan_pemeliharaan_file_url"),
    noSpm: text("no_spm"),
    noSp2d: text("no_sp2d"),
    bpjsKetenagakerjaan: text("bpjs_ketenagakerjaan"),
    bpjsKetenagakerjaanFileName: text("bpjs_ketenagakerjaan_file_name"),
    bpjsKetenagakerjaanFileUrl: text("bpjs_ketenagakerjaan_file_url"),
    rabNominal: numeric("rab_nominal", { precision: 18, scale: 2 })
      .default("0")
      .notNull(),
    rabFileName: text("rab_file_name"),
    rabFileUrl: text("rab_file_url"),
    dokumentasiFileName: text("dokumentasi_file_name"),
    dokumentasiFileUrl: text("dokumentasi_file_url"),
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
    index("idx_pekerjaan_kategori_status_masa")
      .on(table.kategori, table.status, table.masaSelesai)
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

export const pekerjaanDokumentasi = pgTable(
  "pekerjaan_dokumentasi",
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
    urutan: integer("urutan").default(1).notNull(),
    uploadedBy: text("uploaded_by")
      .notNull()
      .references(() => authUser.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("idx_pekerjaan_dokumentasi_pkj").on(table.pekerjaanId)]
);

export const pekerjaanDokumenKelengkapan = pgTable(
  "pekerjaan_dokumen_kelengkapan",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => generateUuidV7()),
    pekerjaanId: uuid("pekerjaan_id")
      .notNull()
      .references(() => pekerjaan.id, { onDelete: "cascade" }),
    jenis: dokumenKelengkapanJenisEnum("jenis").notNull(),
    fileUrl: text("file_url").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: integer("file_size").notNull(),
    urutan: integer("urutan").default(1).notNull(),
    uploadedBy: text("uploaded_by")
      .notNull()
      .references(() => authUser.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_dok_kelengkapan_pkj_jenis").on(table.pekerjaanId, table.jenis),
  ]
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

export const pengajuanPerubahan = pgTable(
  "pengajuan_perubahan",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => generateUuidV7()),
    pekerjaanId: uuid("pekerjaan_id")
      .notNull()
      .references(() => pekerjaan.id, { onDelete: "cascade" }),
    tipe: pengajuanTipeEnum("tipe").notNull(),
    status: pengajuanStatusEnum("status").default("MENUNGGU").notNull(),
    diajukanOleh: text("diajukan_oleh")
      .notNull()
      .references(() => authUser.id, { onDelete: "restrict" }),
    alasanPengajuan: text("alasan_pengajuan").notNull(),
    dataSebelum: jsonb("data_sebelum").$type<PekerjaanInput>().notNull(),
    dataUsulan: jsonb("data_usulan").$type<PekerjaanInput | null>(),
    daftarPerubahan: jsonb("daftar_perubahan")
      .$type<PengajuanFieldDiff[]>()
      .notNull(),
    baseUpdatedAt: timestamp("base_updated_at", { withTimezone: true }).notNull(),
    ditinjauOleh: text("ditinjau_oleh").references(() => authUser.id, {
      onDelete: "set null",
    }),
    catatanAdmin: text("catatan_admin").default("").notNull(),
    catatanRevisiField: jsonb("catatan_revisi_field")
      .$type<Record<string, string>>()
      .default({})
      .notNull(),
    dieditOlehAdmin: boolean("diedit_oleh_admin").default(false).notNull(),
    adminEditedAt: timestamp("admin_edited_at", { withTimezone: true }),
    adminEditedBy: text("admin_edited_by").references(() => authUser.id, {
      onDelete: "set null",
    }),
    ditinjauAt: timestamp("ditinjau_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_pengajuan_status_created").on(table.status, table.createdAt),
    index("idx_pengajuan_pekerjaan").on(table.pekerjaanId),
    index("idx_pengajuan_pengaju").on(table.diajukanOleh, table.createdAt),
    uniqueIndex("uq_pengajuan_pending_per_pekerjaan")
      .on(table.pekerjaanId)
      .where(sql`${table.status} IN ('MENUNGGU', 'PERLU_REVISI')`),
  ]
);

export const notifikasiPengajuan = pgTable(
  "notifikasi_pengajuan",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => generateUuidV7()),
    pengajuanId: uuid("pengajuan_id")
      .notNull()
      .references(() => pengajuanPerubahan.id, { onDelete: "cascade" }),
    pekerjaanId: uuid("pekerjaan_id")
      .notNull()
      .references(() => pekerjaan.id, { onDelete: "cascade" }),
    penerimaUserId: text("penerima_user_id")
      .notNull()
      .references(() => authUser.id, { onDelete: "cascade" }),
    event: notifPengajuanEventEnum("event").notNull(),
    judul: text("judul").notNull(),
    pesan: text("pesan").notNull(),
    isRead: boolean("is_read").default(false).notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_notif_pengajuan_penerima").on(
      table.penerimaUserId,
      table.isRead,
      table.createdAt
    ),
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
  dokumentasi: many(pekerjaanDokumentasi),
  dokumenKelengkapan: many(pekerjaanDokumenKelengkapan),
  riwayat: many(pekerjaanRiwayat),
  notifikasi: many(notifikasiMasa),
  pengajuan: many(pengajuanPerubahan),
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

export const pekerjaanDokumentasiRelations = relations(
  pekerjaanDokumentasi,
  ({ one }) => ({
    pekerjaan: one(pekerjaan, {
      fields: [pekerjaanDokumentasi.pekerjaanId],
      references: [pekerjaan.id],
    }),
  })
);

export const pekerjaanDokumenKelengkapanRelations = relations(
  pekerjaanDokumenKelengkapan,
  ({ one }) => ({
    pekerjaan: one(pekerjaan, {
      fields: [pekerjaanDokumenKelengkapan.pekerjaanId],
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

export const pengajuanPerubahanRelations = relations(
  pengajuanPerubahan,
  ({ one }) => ({
    pekerjaan: one(pekerjaan, {
      fields: [pengajuanPerubahan.pekerjaanId],
      references: [pekerjaan.id],
    }),
    pengaju: one(authUser, {
      fields: [pengajuanPerubahan.diajukanOleh],
      references: [authUser.id],
      relationName: "pengajuan_pengaju",
    }),
    peninjau: one(authUser, {
      fields: [pengajuanPerubahan.ditinjauOleh],
      references: [authUser.id],
      relationName: "pengajuan_peninjau",
    }),
  })
);
