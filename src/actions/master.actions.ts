"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { instansi, pekerjaan, perusahaan } from "@/db/schema";
import { requireAdminSession, requireServerSession } from "@/lib/auth-server";

function revalidateMasterSurfaces() {
  revalidatePath("/");
  revalidatePath("/data-pekerjaan");
  revalidatePath("/admin/pengaturan");
  revalidatePath("/pekerjaan");
  revalidatePath("/dashboard");
}

export async function createInstansiAction(nama: string, kode: string) {
  const { user } = await requireServerSession();
  if (user.role === "observer") {
    return {
      ok: false as const,
      error: "Role Observer tidak memiliki izin menambah instansi.",
    };
  }
  const cleanNama = nama.trim();
  const cleanKode = (kode.trim() || cleanNama.slice(0, 6)).toUpperCase();

  if (cleanNama.length < 2) {
    return { ok: false as const, error: "Nama instansi minimal 2 karakter." };
  }

  const existing = await db
    .select()
    .from(instansi)
    .where(eq(instansi.nama, cleanNama))
    .limit(1);

  if (existing[0]) {
    return { ok: false as const, error: "Nama instansi sudah terdaftar." };
  }

  const [created] = await db
    .insert(instansi)
    .values({ nama: cleanNama, kode: cleanKode })
    .returning();

  revalidateMasterSurfaces();

  return {
    ok: true as const,
    data: {
      id: created.id,
      nama: created.nama,
      kode: created.kode,
      createdAt: created.createdAt.toISOString(),
    },
  };
}

export async function deleteInstansiAction(id: string) {
  await requireAdminSession();

  const used = await db
    .select({ id: pekerjaan.id })
    .from(pekerjaan)
    .where(and(eq(pekerjaan.instansiId, id), isNull(pekerjaan.deletedAt)))
    .limit(1);

  if (used[0]) {
    return {
      ok: false as const,
      error: "Instansi masih digunakan oleh data pekerjaan aktif.",
    };
  }

  await db.delete(instansi).where(eq(instansi.id, id));
  revalidateMasterSurfaces();
  return { ok: true as const };
}

export async function createPerusahaanAction(
  nama: string,
  kontak: string,
  alamat: string
) {
  const { user } = await requireServerSession();
  if (user.role === "observer") {
    return {
      ok: false as const,
      error: "Role Observer tidak memiliki izin menambah perusahaan.",
    };
  }
  const cleanNama = nama.trim();

  if (cleanNama.length < 2) {
    return { ok: false as const, error: "Nama perusahaan minimal 2 karakter." };
  }

  const existing = await db
    .select()
    .from(perusahaan)
    .where(eq(perusahaan.nama, cleanNama))
    .limit(1);

  if (existing[0]) {
    return { ok: false as const, error: "Nama perusahaan sudah terdaftar." };
  }

  const [created] = await db
    .insert(perusahaan)
    .values({
      nama: cleanNama,
      kontak: kontak.trim(),
      alamat: alamat.trim(),
    })
    .returning();

  revalidateMasterSurfaces();

  return {
    ok: true as const,
    data: {
      id: created.id,
      nama: created.nama,
      kontak: created.kontak,
      alamat: created.alamat,
      createdAt: created.createdAt.toISOString(),
    },
  };
}

export async function deletePerusahaanAction(id: string) {
  await requireAdminSession();

  const used = await db
    .select({ id: pekerjaan.id })
    .from(pekerjaan)
    .where(and(eq(pekerjaan.perusahaanId, id), isNull(pekerjaan.deletedAt)))
    .limit(1);

  if (used[0]) {
    return {
      ok: false as const,
      error: "Perusahaan masih digunakan oleh data pekerjaan aktif.",
    };
  }

  await db.delete(perusahaan).where(eq(perusahaan.id, id));
  revalidateMasterSurfaces();
  return { ok: true as const };
}
