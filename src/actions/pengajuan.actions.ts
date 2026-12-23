"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull, ne } from "drizzle-orm";
import { db, withTransaction } from "@/db";
import { user as authUser } from "@/db/auth-schema";
import {
  instansi,
  pekerjaan,
  pekerjaanDokumentasi,
  pekerjaanGambar,
  pekerjaanRiwayat,
  pengajuanPerubahan,
  perusahaan,
} from "@/db/schema";
import { requireServerSession } from "@/lib/auth-server";
import { syncDeadlineNotifications } from "@/lib/db-queries";
import { diffPekerjaan } from "@/lib/diff-pekerjaan";
import {
  ajukanHapusSchema,
  ajukanUbahSchema,
  batalkanPengajuanSchema,
  setujuiPengajuanSchema,
  tolakPengajuanSchema,
} from "@/lib/validators/pengajuan";
import type { PekerjaanInput, PekerjaanStatus } from "@/types/domain";

class PengajuanFlowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PengajuanFlowError";
  }
}

function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let i = 0; i < 5 && current && typeof current === "object"; i += 1) {
    if ("code" in current && String((current as { code?: string }).code) === "23505") {
      return true;
    }
    current = "cause" in current ? (current as { cause?: unknown }).cause : undefined;
  }
  return false;
}

function revalidatePengajuanSurfaces(pekerjaanId?: string, includePublic = false) {
  if (includePublic) {
    revalidatePath("/");
    revalidatePath("/data-pekerjaan");
  }
  revalidatePath("/dashboard");
  revalidatePath("/pekerjaan");
  if (pekerjaanId) revalidatePath(`/pekerjaan/${pekerjaanId}`);
  revalidatePath("/notifikasi");
  revalidatePath("/pengajuan");
}

type JobRow = typeof pekerjaan.$inferSelect;
type GambarRow = typeof pekerjaanGambar.$inferSelect;
type DokumentasiRow = typeof pekerjaanDokumentasi.$inferSelect;

function normalizeUsulan(
  input: Omit<PekerjaanInput, "gambar" | "dokumentasi"> & {
    gambar?: Array<
      Partial<PekerjaanInput["gambar"][number]> & {
        fileUrl: string;
        fileName: string;
        mimeType: string;
        fileSize: number;
      }
    >;
    dokumentasi?: Array<
      Partial<NonNullable<PekerjaanInput["dokumentasi"]>[number]> & {
        fileUrl: string;
        fileName: string;
        mimeType: string;
        fileSize: number;
      }
    >;
  },
  uploadedBy: string
): PekerjaanInput {
  const normalizedDok = (input.dokumentasi ?? []).map((dok, index) => ({
    id: dok.id || `usulan-dok-${index + 1}`,
    fileUrl: dok.fileUrl,
    fileName: dok.fileName,
    mimeType: dok.mimeType,
    fileSize: dok.fileSize,
    urutan: dok.urutan ?? index + 1,
    uploadedBy: dok.uploadedBy || uploadedBy,
    createdAt: dok.createdAt || new Date().toISOString(),
  }));
  const firstDok = normalizedDok[0] ?? null;

  return {
    ...input,
    nomorSpk: input.nomorSpk?.trim() || null,
    jaminanPelaksanaan: input.jaminanPelaksanaan?.trim() || null,
    jaminanPelaksanaanFileName: input.jaminanPelaksanaanFileName ?? null,
    jaminanPelaksanaanFileUrl: input.jaminanPelaksanaanFileUrl ?? null,
    jaminanPemeliharaan: input.jaminanPemeliharaan?.trim() || null,
    jaminanPemeliharaanFileName: input.jaminanPemeliharaanFileName ?? null,
    jaminanPemeliharaanFileUrl: input.jaminanPemeliharaanFileUrl ?? null,
    bpjs: input.bpjs?.trim() || null,
    bpjsFileName: input.bpjsFileName ?? null,
    bpjsFileUrl: input.bpjsFileUrl ?? null,
    noSpm: input.noSpm?.trim() || null,
    noSp2d: input.noSp2d?.trim() || null,
    bpjsKetenagakerjaan: input.bpjsKetenagakerjaan?.trim() || null,
    bpjsKetenagakerjaanFileName: input.bpjsKetenagakerjaanFileName ?? null,
    bpjsKetenagakerjaanFileUrl: input.bpjsKetenagakerjaanFileUrl ?? null,
    rabFileName: input.rabFileName ?? null,
    rabFileUrl: input.rabFileUrl ?? null,
    dokumentasiFileName: firstDok?.fileName ?? input.dokumentasiFileName ?? null,
    dokumentasiFileUrl: firstDok?.fileUrl ?? input.dokumentasiFileUrl ?? null,
    keterangan: input.keterangan ?? "",
    gambar: (input.gambar ?? []).map((gambar, index) => ({
      id: gambar.id || `usulan-${index + 1}`,
      fileUrl: gambar.fileUrl,
      fileName: gambar.fileName,
      mimeType: gambar.mimeType,
      fileSize: gambar.fileSize,
      caption: gambar.caption ?? "",
      urutan: gambar.urutan ?? index + 1,
      uploadedBy: gambar.uploadedBy || uploadedBy,
      createdAt: gambar.createdAt || new Date().toISOString(),
    })),
    dokumentasi: normalizedDok,
  };
}

function snapshotFromRow(
  row: JobRow,
  gambar: GambarRow[],
  dokumentasi: DokumentasiRow[] = []
): PekerjaanInput {
  const effectiveDok =
    dokumentasi.length > 0
      ? dokumentasi.map((d) => ({
          id: d.id,
          fileUrl: d.fileUrl,
          fileName: d.fileName,
          mimeType: d.mimeType,
          fileSize: d.fileSize,
          urutan: d.urutan,
          uploadedBy: d.uploadedBy,
          createdAt: d.createdAt.toISOString(),
        }))
      : row.dokumentasiFileUrl
        ? [
            {
              id: `legacy-${row.id}`,
              fileUrl: row.dokumentasiFileUrl,
              fileName: row.dokumentasiFileName?.trim() || "dokumentasi",
              mimeType: "application/octet-stream",
              fileSize: 0,
              urutan: 1,
              uploadedBy: row.createdBy,
              createdAt: row.createdAt.toISOString(),
            },
          ]
        : [];

  return {
    kategori: row.kategori,
    nomer: row.nomer,
    namaPekerjaan: row.namaPekerjaan,
    instansiId: row.instansiId,
    perusahaanId: row.perusahaanId,
    nomorSpk: row.nomorSpk,
    jaminanPelaksanaan: row.jaminanPelaksanaan ?? null,
    jaminanPelaksanaanFileName: row.jaminanPelaksanaanFileName ?? null,
    jaminanPelaksanaanFileUrl: row.jaminanPelaksanaanFileUrl ?? null,
    jaminanPemeliharaan: row.jaminanPemeliharaan ?? null,
    jaminanPemeliharaanFileName: row.jaminanPemeliharaanFileName ?? null,
    jaminanPemeliharaanFileUrl: row.jaminanPemeliharaanFileUrl ?? null,
    bpjs: row.bpjs ?? null,
    bpjsFileName: row.bpjsFileName ?? null,
    bpjsFileUrl: row.bpjsFileUrl ?? null,
    noSpm: row.noSpm ?? null,
    noSp2d: row.noSp2d ?? null,
    bpjsKetenagakerjaan: row.bpjsKetenagakerjaan ?? null,
    bpjsKetenagakerjaanFileName: row.bpjsKetenagakerjaanFileName ?? null,
    bpjsKetenagakerjaanFileUrl: row.bpjsKetenagakerjaanFileUrl ?? null,
    rabNominal: Number(row.rabNominal),
    rabFileName: row.rabFileName,
    rabFileUrl: row.rabFileUrl,
    dokumentasiFileName: row.dokumentasiFileName,
    dokumentasiFileUrl: row.dokumentasiFileUrl,
    nilaiKontrak: Number(row.nilaiKontrak),
    masaMulai: row.masaMulai,
    masaSelesai: row.masaSelesai,
    bobotProgres: Number(row.bobotProgres),
    status: row.status,
    keterangan: row.keterangan ?? "",
    gambar: gambar.map((g) => ({
      id: g.id,
      fileUrl: g.fileUrl,
      fileName: g.fileName,
      mimeType: g.mimeType,
      fileSize: g.fileSize,
      caption: g.caption,
      urutan: g.urutan,
      uploadedBy: g.uploadedBy,
      createdAt: g.createdAt.toISOString(),
    })),
    dokumentasi: effectiveDok,
  };
}

async function loadOwnedJob(pekerjaanId: string, userId: string) {
  const [existing] = await db
    .select()
    .from(pekerjaan)
    .where(and(eq(pekerjaan.id, pekerjaanId), isNull(pekerjaan.deletedAt)))
    .limit(1);

  if (!existing) {
    return { ok: false as const, error: "Data pekerjaan tidak ditemukan." };
  }
  if (existing.createdBy !== userId) {
    return {
      ok: false as const,
      error: "Hanya pemilik data yang dapat mengajukan perubahan atau penghapusan.",
    };
  }

  const gambar = await db
    .select()
    .from(pekerjaanGambar)
    .where(eq(pekerjaanGambar.pekerjaanId, pekerjaanId))
    .orderBy(pekerjaanGambar.urutan);

  const dokumentasi = await db
    .select()
    .from(pekerjaanDokumentasi)
    .where(eq(pekerjaanDokumentasi.pekerjaanId, pekerjaanId))
    .orderBy(pekerjaanDokumentasi.urutan);

  const [pending] = await db
    .select({ id: pengajuanPerubahan.id })
    .from(pengajuanPerubahan)
    .where(
      and(
        eq(pengajuanPerubahan.pekerjaanId, pekerjaanId),
        eq(pengajuanPerubahan.status, "MENUNGGU")
      )
    )
    .limit(1);

  if (pending) {
    return {
      ok: false as const,
      error:
        "Pekerjaan ini sudah memiliki pengajuan yang menunggu. Lihat atau batalkan pengajuan itu terlebih dahulu.",
    };
  }

  return { ok: true as const, existing, gambar, dokumentasi };
}

export async function createPengajuanUbahAction(raw: {
  pekerjaanId: string;
  alasanPengajuan: string;
  dataUsulan: PekerjaanInput;
}) {
  const { user } = await requireServerSession();
  if (user.role !== "operator") {
    return {
      ok: false as const,
      error: "Admin mengubah data langsung. Pengajuan hanya untuk Operator pemilik data.",
    };
  }

  const parsed = ajukanUbahSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Data pengajuan tidak valid.",
    };
  }

  const owned = await loadOwnedJob(parsed.data.pekerjaanId, user.id);
  if (!owned.ok) return owned;

  const [dup] = await db
    .select({ id: pekerjaan.id })
    .from(pekerjaan)
    .where(
      and(
        eq(pekerjaan.nomer, parsed.data.dataUsulan.nomer),
        ne(pekerjaan.id, parsed.data.pekerjaanId),
        isNull(pekerjaan.deletedAt)
      )
    )
    .limit(1);

  if (dup) {
    return {
      ok: false as const,
      error: "Nomer pekerjaan sudah digunakan oleh data lain.",
    };
  }

  const [instansiRows, perusahaanRows] = await Promise.all([
    db.select({ id: instansi.id, nama: instansi.nama }).from(instansi),
    db.select({ id: perusahaan.id, nama: perusahaan.nama }).from(perusahaan),
  ]);
  const instansiName = new Map(instansiRows.map((row) => [row.id, row.nama]));
  const perusahaanName = new Map(perusahaanRows.map((row) => [row.id, row.nama]));

  const sebelum = snapshotFromRow(
    owned.existing,
    owned.gambar,
    owned.dokumentasi
  );
  const usulan = normalizeUsulan(parsed.data.dataUsulan, user.id);
  const diff = diffPekerjaan(sebelum, usulan, {
    instansiName: (id) => instansiName.get(id) ?? id,
    perusahaanName: (id) => perusahaanName.get(id) ?? id,
  });

  if (!diff.hasChanges) {
    return {
      ok: false as const,
      error: "Belum ada perubahan yang dilakukan pada data.",
    };
  }

  try {
    const [created] = await db
      .insert(pengajuanPerubahan)
      .values({
        pekerjaanId: parsed.data.pekerjaanId,
        tipe: "UBAH",
        status: "MENUNGGU",
        diajukanOleh: user.id,
        alasanPengajuan: parsed.data.alasanPengajuan,
        dataSebelum: sebelum,
        dataUsulan: usulan,
        daftarPerubahan: diff.fields,
        baseUpdatedAt: owned.existing.updatedAt,
      })
      .returning({ id: pengajuanPerubahan.id });

    revalidatePengajuanSurfaces(parsed.data.pekerjaanId);
    return { ok: true as const, id: created.id };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false as const,
        error:
          "Pekerjaan ini sudah memiliki pengajuan yang menunggu. Lihat atau batalkan pengajuan itu terlebih dahulu.",
      };
    }
    throw error;
  }
}

export async function createPengajuanHapusAction(raw: {
  pekerjaanId: string;
  alasanPengajuan: string;
}) {
  const { user } = await requireServerSession();
  if (user.role !== "operator") {
    return {
      ok: false as const,
      error: "Admin menghapus data langsung. Pengajuan hapus hanya untuk Operator pemilik data.",
    };
  }

  const parsed = ajukanHapusSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Data pengajuan tidak valid.",
    };
  }

  const owned = await loadOwnedJob(parsed.data.pekerjaanId, user.id);
  if (!owned.ok) return owned;

  const sebelum = snapshotFromRow(
    owned.existing,
    owned.gambar,
    owned.dokumentasi
  );

  try {
    const [created] = await db
      .insert(pengajuanPerubahan)
      .values({
        pekerjaanId: parsed.data.pekerjaanId,
        tipe: "HAPUS",
        status: "MENUNGGU",
        diajukanOleh: user.id,
        alasanPengajuan: parsed.data.alasanPengajuan,
        dataSebelum: sebelum,
        dataUsulan: null,
        daftarPerubahan: [
          {
            field: "hapus",
            label: "Penghapusan",
            sebelum: sebelum.namaPekerjaan,
            sesudah: "Diajukan untuk dihapus",
            kind: "text",
            changed: true,
          },
        ],
        baseUpdatedAt: owned.existing.updatedAt,
      })
      .returning({ id: pengajuanPerubahan.id });

    revalidatePengajuanSurfaces(parsed.data.pekerjaanId);
    return { ok: true as const, id: created.id };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false as const,
        error:
          "Pekerjaan ini sudah memiliki pengajuan yang menunggu. Lihat atau batalkan pengajuan itu terlebih dahulu.",
      };
    }
    throw error;
  }
}

export async function cancelPengajuanAction(raw: { id: string }) {
  const { user } = await requireServerSession();
  if (user.role !== "operator") {
    return {
      ok: false as const,
      error: "Hanya Operator pemilik pengajuan yang dapat membatalkannya.",
    };
  }

  const parsed = batalkanPengajuanSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: "Pengajuan tidak valid." };
  }

  const [row] = await db
    .select()
    .from(pengajuanPerubahan)
    .where(eq(pengajuanPerubahan.id, parsed.data.id))
    .limit(1);

  if (!row) return { ok: false as const, error: "Pengajuan tidak ditemukan." };
  if (row.diajukanOleh !== user.id) {
    return {
      ok: false as const,
      error: "Hanya Operator pemilik pengajuan yang dapat membatalkannya.",
    };
  }
  if (row.status !== "MENUNGGU") {
    return {
      ok: false as const,
      error: "Hanya pengajuan yang masih menunggu yang dapat dibatalkan.",
    };
  }

  const cancelled = await db
    .update(pengajuanPerubahan)
    .set({
      status: "DIBATALKAN",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(pengajuanPerubahan.id, row.id),
        eq(pengajuanPerubahan.status, "MENUNGGU")
      )
    )
    .returning({ id: pengajuanPerubahan.id });

  if (cancelled.length === 0) {
    return {
      ok: false as const,
      error: "Hanya pengajuan yang masih menunggu yang dapat dibatalkan.",
    };
  }

  revalidatePengajuanSurfaces(row.pekerjaanId);
  return { ok: true as const, id: row.id };
}

async function loadPendingForReview(id: string) {
  const [row] = await db
    .select()
    .from(pengajuanPerubahan)
    .where(eq(pengajuanPerubahan.id, id))
    .limit(1);

  if (!row) return { ok: false as const, error: "Pengajuan tidak ditemukan." };
  if (row.status !== "MENUNGGU") {
    return {
      ok: false as const,
      error: "Pengajuan ini sudah tidak menunggu keputusan.",
    };
  }
  return { ok: true as const, row };
}

export async function rejectPengajuanAction(raw: {
  id: string;
  catatanAdmin: string;
}) {
  const { user } = await requireServerSession();
  if (user.role !== "admin") {
    return { ok: false as const, error: "Hanya Admin yang dapat menolak pengajuan." };
  }

  const parsed = tolakPengajuanSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Catatan penolakan wajib diisi.",
    };
  }

  const loaded = await loadPendingForReview(parsed.data.id);
  if (!loaded.ok) return loaded;

  const rejected = await db
    .update(pengajuanPerubahan)
    .set({
      status: "DITOLAK",
      catatanAdmin: parsed.data.catatanAdmin,
      ditinjauOleh: user.id,
      ditinjauAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(pengajuanPerubahan.id, loaded.row.id),
        eq(pengajuanPerubahan.status, "MENUNGGU")
      )
    )
    .returning({ id: pengajuanPerubahan.id });

  if (rejected.length === 0) {
    return {
      ok: false as const,
      error: "Pengajuan ini sudah tidak menunggu keputusan.",
    };
  }

  revalidatePengajuanSurfaces(loaded.row.pekerjaanId);
  return { ok: true as const, id: loaded.row.id };
}

export async function approvePengajuanAction(raw: {
  id: string;
  catatanAdmin?: string;
}) {
  const { user } = await requireServerSession();
  if (user.role !== "admin") {
    return {
      ok: false as const,
      error: "Hanya Admin yang dapat menyetujui pengajuan.",
    };
  }

  const parsed = setujuiPengajuanSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Pengajuan tidak valid.",
    };
  }

  const loaded = await loadPendingForReview(parsed.data.id);
  if (!loaded.ok) return loaded;
  const row = loaded.row;

  const [pengaju] = await db
    .select({ name: authUser.name })
    .from(authUser)
    .where(eq(authUser.id, row.diajukanOleh))
    .limit(1);
  const pengajuName = pengaju?.name?.trim() || "Operator";
  const catatanAdmin = parsed.data.catatanAdmin?.trim() ?? "";
  const riwayatCatatan = [
    `Disetujui dari pengajuan ${pengajuName}: ${row.alasanPengajuan}`,
    catatanAdmin ? `Catatan admin: ${catatanAdmin}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  try {
    await withTransaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(pengajuanPerubahan)
        .where(eq(pengajuanPerubahan.id, row.id))
        .limit(1);
      if (!current || current.status !== "MENUNGGU") {
        throw new PengajuanFlowError("Pengajuan ini sudah tidak menunggu keputusan.");
      }

      const [job] = await tx
        .select()
        .from(pekerjaan)
        .where(and(eq(pekerjaan.id, current.pekerjaanId), isNull(pekerjaan.deletedAt)))
        .limit(1);
      if (!job) {
        throw new PengajuanFlowError(
          "Data pekerjaan tidak ditemukan atau sudah dihapus."
        );
      }

      if (current.tipe === "HAPUS") {
        await tx
          .update(pekerjaan)
          .set({
            deletedAt: new Date(),
            updatedBy: user.id,
            updatedAt: new Date(),
          })
          .where(eq(pekerjaan.id, job.id));

        await tx.insert(pekerjaanRiwayat).values({
          pekerjaanId: job.id,
          bobotLama: job.bobotProgres,
          bobotBaru: job.bobotProgres,
          statusLama: job.status,
          statusBaru: job.status,
          catatan: riwayatCatatan,
          changedBy: user.id,
        });
      } else {
        const usulan = current.dataUsulan;
        if (!usulan) {
          throw new PengajuanFlowError("Usulan perubahan tidak ditemukan.");
        }

        const [dup] = await tx
          .select({ id: pekerjaan.id })
          .from(pekerjaan)
          .where(
            and(
              eq(pekerjaan.nomer, usulan.nomer),
              ne(pekerjaan.id, job.id),
              isNull(pekerjaan.deletedAt)
            )
          )
          .limit(1);
        if (dup) {
          throw new PengajuanFlowError(
            "Nomer pekerjaan sudah digunakan oleh data lain."
          );
        }

        const usulanDok =
          usulan.dokumentasi && usulan.dokumentasi.length > 0
            ? usulan.dokumentasi
            : usulan.dokumentasiFileUrl
              ? [
                  {
                    fileUrl: usulan.dokumentasiFileUrl,
                    fileName:
                      usulan.dokumentasiFileName?.trim() || "dokumentasi",
                    mimeType: "application/octet-stream",
                    fileSize: 0,
                    urutan: 1,
                    uploadedBy: current.diajukanOleh,
                    createdAt: new Date().toISOString(),
                  },
                ]
              : [];
        const firstDok = usulanDok[0] ?? null;

        await tx
          .update(pekerjaan)
          .set({
            kategori: usulan.kategori,
            nomer: usulan.nomer,
            namaPekerjaan: usulan.namaPekerjaan,
            instansiId: usulan.instansiId,
            perusahaanId: usulan.perusahaanId,
            nomorSpk: usulan.nomorSpk?.trim() || null,
            jaminanPelaksanaan: usulan.jaminanPelaksanaan?.trim() || null,
            jaminanPelaksanaanFileName:
              usulan.jaminanPelaksanaanFileName ?? null,
            jaminanPelaksanaanFileUrl: usulan.jaminanPelaksanaanFileUrl ?? null,
            jaminanPemeliharaan: usulan.jaminanPemeliharaan?.trim() || null,
            jaminanPemeliharaanFileName:
              usulan.jaminanPemeliharaanFileName ?? null,
            jaminanPemeliharaanFileUrl:
              usulan.jaminanPemeliharaanFileUrl ?? null,
            bpjs: usulan.bpjs?.trim() || null,
            bpjsFileName: usulan.bpjsFileName ?? null,
            bpjsFileUrl: usulan.bpjsFileUrl ?? null,
            noSpm: usulan.noSpm?.trim() || null,
            noSp2d: usulan.noSp2d?.trim() || null,
            bpjsKetenagakerjaan: usulan.bpjsKetenagakerjaan?.trim() || null,
            bpjsKetenagakerjaanFileName:
              usulan.bpjsKetenagakerjaanFileName ?? null,
            bpjsKetenagakerjaanFileUrl:
              usulan.bpjsKetenagakerjaanFileUrl ?? null,
            rabNominal: Number(usulan.rabNominal).toFixed(2),
            rabFileName: usulan.rabFileName ?? null,
            rabFileUrl: usulan.rabFileUrl ?? null,
            dokumentasiFileName: firstDok?.fileName ?? null,
            dokumentasiFileUrl: firstDok?.fileUrl ?? null,
            nilaiKontrak: Number(usulan.nilaiKontrak).toFixed(2),
            masaMulai: usulan.masaMulai,
            masaSelesai: usulan.masaSelesai,
            bobotProgres: Number(usulan.bobotProgres).toFixed(2),
            status: usulan.status as PekerjaanStatus,
            keterangan: usulan.keterangan ?? "",
            updatedBy: user.id,
            updatedAt: new Date(),
          })
          .where(eq(pekerjaan.id, job.id));

        const existingGambar = await tx
          .select()
          .from(pekerjaanGambar)
          .where(eq(pekerjaanGambar.pekerjaanId, job.id));
        const existingGambarByUrl = new Map(
          existingGambar.map((g) => [g.fileUrl, g])
        );

        await tx
          .delete(pekerjaanGambar)
          .where(eq(pekerjaanGambar.pekerjaanId, job.id));

        if (usulan.gambar.length > 0) {
          await tx.insert(pekerjaanGambar).values(
            usulan.gambar.map((g, index) => {
              const previous = existingGambarByUrl.get(g.fileUrl);
              const parsedCreatedAt = g.createdAt
                ? new Date(g.createdAt)
                : new Date();
              const createdAt = Number.isNaN(parsedCreatedAt.getTime())
                ? new Date()
                : parsedCreatedAt;
              return {
                pekerjaanId: job.id,
                fileUrl: g.fileUrl,
                fileName: g.fileName,
                mimeType: g.mimeType,
                fileSize: g.fileSize,
                caption: g.caption ?? "",
                urutan: index + 1,
                uploadedBy:
                  previous?.uploadedBy ?? g.uploadedBy ?? current.diajukanOleh,
                createdAt: previous?.createdAt ?? createdAt,
              };
            })
          );
        }

        const existingDok = await tx
          .select()
          .from(pekerjaanDokumentasi)
          .where(eq(pekerjaanDokumentasi.pekerjaanId, job.id));
        const existingDokByUrl = new Map(
          existingDok.map((d) => [d.fileUrl, d])
        );

        await tx
          .delete(pekerjaanDokumentasi)
          .where(eq(pekerjaanDokumentasi.pekerjaanId, job.id));

        if (usulanDok.length > 0) {
          await tx.insert(pekerjaanDokumentasi).values(
            usulanDok.map((d, index) => {
              const previous = existingDokByUrl.get(d.fileUrl);
              const parsedCreatedAt = d.createdAt
                ? new Date(d.createdAt)
                : new Date();
              const createdAt = Number.isNaN(parsedCreatedAt.getTime())
                ? new Date()
                : parsedCreatedAt;
              return {
                pekerjaanId: job.id,
                fileUrl: d.fileUrl,
                fileName: d.fileName,
                mimeType: d.mimeType,
                fileSize: d.fileSize,
                urutan: index + 1,
                uploadedBy:
                  previous?.uploadedBy ?? d.uploadedBy ?? current.diajukanOleh,
                createdAt: previous?.createdAt ?? createdAt,
              };
            })
          );
        }

        await tx.insert(pekerjaanRiwayat).values({
          pekerjaanId: job.id,
          bobotLama: job.bobotProgres,
          bobotBaru: Number(usulan.bobotProgres).toFixed(2),
          statusLama: job.status,
          statusBaru: usulan.status,
          catatan: riwayatCatatan,
          changedBy: user.id,
        });
      }

      await tx
        .update(pengajuanPerubahan)
        .set({
          status: "DISETUJUI",
          catatanAdmin,
          ditinjauOleh: user.id,
          ditinjauAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(pengajuanPerubahan.id, current.id));
    });
  } catch (error) {
    if (error instanceof PengajuanFlowError) {
      return { ok: false as const, error: error.message };
    }
    throw error;
  }

  await syncDeadlineNotifications();
  revalidatePengajuanSurfaces(row.pekerjaanId, true);
  revalidatePath(`/pengajuan/${row.id}`);
  return { ok: true as const, id: row.id };
}
