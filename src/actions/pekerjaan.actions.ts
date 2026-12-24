"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  pekerjaan,
  pekerjaanDokumenKelengkapan,
  pekerjaanDokumentasi,
  pekerjaanGambar,
  pekerjaanRiwayat,
} from "@/db/schema";
import { auth } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import {
  getPengaturanSistem,
  syncDeadlineNotifications,
} from "@/lib/db-queries";
import {
  pekerjaanInputSchema,
  quickProgresSchema,
} from "@/lib/validators/pekerjaan";
import type {
  PekerjaanInput,
  PekerjaanKategori,
  PekerjaanStatus,
} from "@/types/domain";

function resolveNormalizedDokumentasi(
  input: {
    dokumentasi?: Array<{
      fileUrl: string;
      fileName: string;
      mimeType: string;
      fileSize: number;
    }>;
    dokumentasiFileName?: string | null;
    dokumentasiFileUrl?: string | null;
  },
  hadExplicitArray: boolean
) {
  const list = input.dokumentasi ?? [];
  if (list.length > 0) {
    return list;
  }
  if (!hadExplicitArray && input.dokumentasiFileUrl?.trim()) {
    return [
      {
        fileUrl: input.dokumentasiFileUrl.trim(),
        fileName: input.dokumentasiFileName?.trim() || "dokumentasi",
        mimeType: "application/octet-stream",
        fileSize: 0,
      },
    ];
  }
  return [];
}

function revalidatePekerjaanSurfaces(pekerjaanId?: string) {
  revalidatePath("/");
  revalidatePath("/data-pekerjaan");
  revalidatePath("/dashboard");
  revalidatePath("/pekerjaan");
  if (pekerjaanId) revalidatePath(`/pekerjaan/${pekerjaanId}`);
  revalidatePath("/notifikasi");
}

export async function generateNextNomorAction(
  kategori?: PekerjaanKategori
): Promise<string> {
  const { user } = await requireServerSession();
  if (user.role === "observer") {
    throw new Error("FORBIDDEN: Role Observer tidak dapat membuat nomor pekerjaan.");
  }
  const settings = await getPengaturanSistem();
  const prefix =
    kategori === "PENGADAAN_BARANG_JASA"
      ? settings.prefixNomorPbj?.trim() || "PBJ-2026-"
      : kategori === "REHAB_RENOVASI"
        ? settings.prefixNomorRehab?.trim() || "RHN-2026-"
        : settings.prefixNomorOtomatis || "PKJ-2026-";
  const rows = await db
    .select({ nomer: pekerjaan.nomer })
    .from(pekerjaan)
    .where(isNull(pekerjaan.deletedAt));

  let maxNum = 0;
  for (const r of rows) {
    if (r.nomer.startsWith(prefix)) {
      const n = parseInt(r.nomer.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, "0")}`;
}

export async function createPekerjaanAction(rawInput: PekerjaanInput) {
  const { user } = await requireServerSession();
  if (user.role === "observer") {
    return {
      ok: false as const,
      error: "Role Observer hanya memiliki akses monitoring.",
    };
  }
  const perm = await auth.api.userHasPermission({
    body: {
      userId: user.id,
      permissions: { pekerjaan: ["create"] },
    },
  });
  if (!perm.success) {
    return { ok: false as const, error: "Tidak memiliki izin menambah data." };
  }

  const parsed = pekerjaanInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Data tidak valid.",
    };
  }
  const input = parsed.data;
  const dokumentasiItems = resolveNormalizedDokumentasi(
    input,
    Array.isArray(rawInput.dokumentasi)
  );
  const firstDok = dokumentasiItems[0] ?? null;

  const existingNomer = await db
    .select({ id: pekerjaan.id })
    .from(pekerjaan)
    .where(and(eq(pekerjaan.nomer, input.nomer), isNull(pekerjaan.deletedAt)))
    .limit(1);

  if (existingNomer[0]) {
    return {
      ok: false as const,
      error: "Nomer pekerjaan sudah digunakan oleh data lain.",
    };
  }

  const [created] = await db
    .insert(pekerjaan)
    .values({
      kategori: input.kategori,
      nomer: input.nomer,
      namaPekerjaan: input.namaPekerjaan,
      instansiId: input.instansiId,
      perusahaanId: input.perusahaanId,
      nomorSpk: input.nomorSpk?.trim() || null,
      jaminanPelaksanaan: input.jaminanPelaksanaan?.trim() || null,
      jaminanPelaksanaanFileName: input.jaminanPelaksanaanFileName ?? null,
      jaminanPelaksanaanFileUrl: input.jaminanPelaksanaanFileUrl ?? null,
      jaminanPemeliharaan: input.jaminanPemeliharaan?.trim() || null,
      jaminanPemeliharaanFileName: input.jaminanPemeliharaanFileName ?? null,
      jaminanPemeliharaanFileUrl: input.jaminanPemeliharaanFileUrl ?? null,
      noSpm: input.noSpm?.trim() || null,
      noSp2d: input.noSp2d?.trim() || null,
      bpjsKetenagakerjaan: input.bpjsKetenagakerjaan?.trim() || null,
      bpjsKetenagakerjaanFileName: input.bpjsKetenagakerjaanFileName ?? null,
      bpjsKetenagakerjaanFileUrl: input.bpjsKetenagakerjaanFileUrl ?? null,
      rabNominal: input.rabNominal.toFixed(2),
      rabFileName: input.rabFileName ?? null,
      rabFileUrl: input.rabFileUrl ?? null,
      dokumentasiFileName: firstDok?.fileName ?? null,
      dokumentasiFileUrl: firstDok?.fileUrl ?? null,
      nilaiKontrak: input.nilaiKontrak.toFixed(2),
      masaMulai: input.masaMulai,
      masaSelesai: input.masaSelesai,
      bobotProgres: input.bobotProgres.toFixed(2),
      status: input.status,
      keterangan: input.keterangan ?? "",
      createdBy: user.id,
      updatedBy: user.id,
    })
    .returning();

  if (input.gambar.length > 0) {
    await db.insert(pekerjaanGambar).values(
      input.gambar.map((g, i) => ({
        pekerjaanId: created.id,
        fileUrl: g.fileUrl,
        fileName: g.fileName,
        mimeType: g.mimeType,
        fileSize: g.fileSize,
        caption: g.caption ?? "",
        urutan: i + 1,
        uploadedBy: user.id,
      }))
    );
  }

  if (dokumentasiItems.length > 0) {
    await db.insert(pekerjaanDokumentasi).values(
      dokumentasiItems.map((d, i) => ({
        pekerjaanId: created.id,
        fileUrl: d.fileUrl,
        fileName: d.fileName,
        mimeType: d.mimeType,
        fileSize: d.fileSize,
        urutan: i + 1,
        uploadedBy: user.id,
      }))
    );
  }

  if (input.dokumenKelengkapan.length > 0) {
    await db.insert(pekerjaanDokumenKelengkapan).values(
      input.dokumenKelengkapan.map((k, i) => ({
        pekerjaanId: created.id,
        jenis: k.jenis,
        fileUrl: k.fileUrl,
        fileName: k.fileName,
        mimeType: k.mimeType,
        fileSize: k.fileSize,
        urutan: i + 1,
        uploadedBy: user.id,
      }))
    );
  }

  await db.insert(pekerjaanRiwayat).values({
    pekerjaanId: created.id,
    bobotLama: "0.00",
    bobotBaru: input.bobotProgres.toFixed(2),
    statusLama: "DRAFT",
    statusBaru: input.status,
    catatan: input.catatanPerubahan?.trim() || "Pencatatan pekerjaan awal.",
    changedBy: user.id,
  });

  await syncDeadlineNotifications();
  revalidatePekerjaanSurfaces();

  return { ok: true as const, id: created.id };
}

export async function updatePekerjaanAction(
  id: string,
  rawInput: PekerjaanInput
) {
  const { user } = await requireServerSession();
  if (user.role !== "admin") {
    return {
      ok: false as const,
      error:
        user.role === "observer"
          ? "Role Observer hanya memiliki akses monitoring."
          : "Operator hanya dapat menginput data. Untuk perubahan atau edit, silakan hubungi Administrator.",
    };
  }

  const [existing] = await db
    .select()
    .from(pekerjaan)
    .where(and(eq(pekerjaan.id, id), isNull(pekerjaan.deletedAt)))
    .limit(1);

  if (!existing) {
    return { ok: false as const, error: "Data pekerjaan tidak ditemukan." };
  }

  const parsed = pekerjaanInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Data tidak valid.",
    };
  }
  const input = parsed.data;
  const dokumentasiItems = resolveNormalizedDokumentasi(
    input,
    Array.isArray(rawInput.dokumentasi)
  );
  const firstDok = dokumentasiItems[0] ?? null;

  const dup = await db
    .select({ id: pekerjaan.id })
    .from(pekerjaan)
    .where(
      and(
        eq(pekerjaan.nomer, input.nomer),
        ne(pekerjaan.id, id),
        isNull(pekerjaan.deletedAt)
      )
    )
    .limit(1);

  if (dup[0]) {
    return {
      ok: false as const,
      error: "Nomer pekerjaan sudah digunakan oleh data lain.",
    };
  }

  await db
    .update(pekerjaan)
    .set({
      kategori: input.kategori,
      nomer: input.nomer,
      namaPekerjaan: input.namaPekerjaan,
      instansiId: input.instansiId,
      perusahaanId: input.perusahaanId,
      nomorSpk: input.nomorSpk?.trim() || null,
      jaminanPelaksanaan: input.jaminanPelaksanaan?.trim() || null,
      jaminanPelaksanaanFileName: input.jaminanPelaksanaanFileName ?? null,
      jaminanPelaksanaanFileUrl: input.jaminanPelaksanaanFileUrl ?? null,
      jaminanPemeliharaan: input.jaminanPemeliharaan?.trim() || null,
      jaminanPemeliharaanFileName: input.jaminanPemeliharaanFileName ?? null,
      jaminanPemeliharaanFileUrl: input.jaminanPemeliharaanFileUrl ?? null,
      noSpm: input.noSpm?.trim() || null,
      noSp2d: input.noSp2d?.trim() || null,
      bpjsKetenagakerjaan: input.bpjsKetenagakerjaan?.trim() || null,
      bpjsKetenagakerjaanFileName: input.bpjsKetenagakerjaanFileName ?? null,
      bpjsKetenagakerjaanFileUrl: input.bpjsKetenagakerjaanFileUrl ?? null,
      rabNominal: input.rabNominal.toFixed(2),
      rabFileName: input.rabFileName ?? null,
      rabFileUrl: input.rabFileUrl ?? null,
      dokumentasiFileName: firstDok?.fileName ?? null,
      dokumentasiFileUrl: firstDok?.fileUrl ?? null,
      nilaiKontrak: input.nilaiKontrak.toFixed(2),
      masaMulai: input.masaMulai,
      masaSelesai: input.masaSelesai,
      bobotProgres: input.bobotProgres.toFixed(2),
      status: input.status,
      keterangan: input.keterangan ?? "",
      updatedBy: user.id,
      updatedAt: new Date(),
    })
    .where(eq(pekerjaan.id, id));

  // Sinkronkan galeri gambar
  await db.delete(pekerjaanGambar).where(eq(pekerjaanGambar.pekerjaanId, id));
  if (input.gambar.length > 0) {
    await db.insert(pekerjaanGambar).values(
      input.gambar.map((g, i) => ({
        pekerjaanId: id,
        fileUrl: g.fileUrl,
        fileName: g.fileName,
        mimeType: g.mimeType,
        fileSize: g.fileSize,
        caption: g.caption ?? "",
        urutan: i + 1,
        uploadedBy: user.id,
      }))
    );
  }

  // Sinkronkan lampiran dokumentasi
  await db
    .delete(pekerjaanDokumentasi)
    .where(eq(pekerjaanDokumentasi.pekerjaanId, id));
  if (dokumentasiItems.length > 0) {
    await db.insert(pekerjaanDokumentasi).values(
      dokumentasiItems.map((d, i) => ({
        pekerjaanId: id,
        fileUrl: d.fileUrl,
        fileName: d.fileName,
        mimeType: d.mimeType,
        fileSize: d.fileSize,
        urutan: i + 1,
        uploadedBy: user.id,
      }))
    );
  }

  // Sinkronkan dokumen kelengkapan (Laporan, Shop Drawing, As Built Drawing, CCO)
  await db
    .delete(pekerjaanDokumenKelengkapan)
    .where(eq(pekerjaanDokumenKelengkapan.pekerjaanId, id));
  if (input.dokumenKelengkapan.length > 0) {
    await db.insert(pekerjaanDokumenKelengkapan).values(
      input.dokumenKelengkapan.map((k, i) => ({
        pekerjaanId: id,
        jenis: k.jenis,
        fileUrl: k.fileUrl,
        fileName: k.fileName,
        mimeType: k.mimeType,
        fileSize: k.fileSize,
        urutan: i + 1,
        uploadedBy: user.id,
      }))
    );
  }

  const oldBobot = Number(existing.bobotProgres);
  const changed =
    oldBobot !== input.bobotProgres ||
    existing.status !== input.status ||
    Boolean(input.catatanPerubahan?.trim());

  if (changed) {
    await db.insert(pekerjaanRiwayat).values({
      pekerjaanId: id,
      bobotLama: oldBobot.toFixed(2),
      bobotBaru: input.bobotProgres.toFixed(2),
      statusLama: existing.status,
      statusBaru: input.status,
      catatan: input.catatanPerubahan?.trim() || "Pembaruan data pekerjaan.",
      changedBy: user.id,
    });
  }

  await syncDeadlineNotifications();
  revalidatePekerjaanSurfaces(id);

  return { ok: true as const, id };
}

export async function quickUpdateProgresAction(params: {
  id: string;
  bobotBaru: number;
  statusBaru: PekerjaanStatus;
  catatan: string;
}) {
  const { user } = await requireServerSession();
  if (user.role !== "admin") {
    return {
      ok: false as const,
      error:
        user.role === "observer"
          ? "Role Observer hanya memiliki akses monitoring."
          : "Operator hanya dapat menginput data. Untuk perubahan bobot atau status, silakan hubungi Administrator.",
    };
  }

  const parsed = quickProgresSchema.safeParse({
    pekerjaanId: params.id,
    bobotBaru: params.bobotBaru,
    statusBaru: params.statusBaru,
    catatan: params.catatan,
  });
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Input progres tidak valid.",
    };
  }

  const [existing] = await db
    .select()
    .from(pekerjaan)
    .where(and(eq(pekerjaan.id, params.id), isNull(pekerjaan.deletedAt)))
    .limit(1);

  if (!existing) {
    return { ok: false as const, error: "Pekerjaan tidak ditemukan." };
  }

  await db
    .update(pekerjaan)
    .set({
      bobotProgres: parsed.data.bobotBaru.toFixed(2),
      status: parsed.data.statusBaru,
      updatedBy: user.id,
      updatedAt: new Date(),
    })
    .where(eq(pekerjaan.id, params.id));

  await db.insert(pekerjaanRiwayat).values({
    pekerjaanId: params.id,
    bobotLama: Number(existing.bobotProgres).toFixed(2),
    bobotBaru: parsed.data.bobotBaru.toFixed(2),
    statusLama: existing.status,
    statusBaru: parsed.data.statusBaru,
    catatan: parsed.data.catatan.trim() || "Pembaruan cepat bobot progres.",
    changedBy: user.id,
  });

  await syncDeadlineNotifications();
  revalidatePekerjaanSurfaces(params.id);

  return { ok: true as const };
}

export async function deletePekerjaanAction(id: string) {
  const { user } = await requireServerSession();
  const perm = await auth.api.userHasPermission({
    body: {
      userId: user.id,
      permissions: { pekerjaan: ["delete"] },
    },
  });
  if (!perm.success || user.role !== "admin") {
    return {
      ok: false as const,
      error: "Hanya Admin yang dapat menghapus data pekerjaan.",
    };
  }

  await db
    .update(pekerjaan)
    .set({ deletedAt: new Date(), updatedBy: user.id })
    .where(eq(pekerjaan.id, id));

  revalidatePekerjaanSurfaces();
  return { ok: true as const };
}
