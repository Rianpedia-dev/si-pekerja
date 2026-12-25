"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { and, eq, ne, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { user as authUser } from "@/db/auth-schema";
import {
  notifikasiMasa,
  pekerjaan,
  pekerjaanDokumenKelengkapan,
  pekerjaanDokumentasi,
  pekerjaanGambar,
  pekerjaanRiwayat,
  pengajuanPerubahan,
} from "@/db/schema";
import { auth } from "@/lib/auth";
import { requireAdminSession } from "@/lib/auth-server";
import type { UserRole } from "@/types/domain";

const userRoleSchema = z.enum(["admin", "operator", "observer"]);
const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username minimal 3 karakter.")
  .max(30, "Username maksimal 30 karakter.");

function toInternalEmailSlug(username: string): string {
  return (
    username
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, ".")
      .replace(/^\.+|\.+$/g, "") || "user"
  );
}

function getPgCode(err: unknown): string | undefined {
  if (!err || typeof err !== "object") return undefined;
  const direct = (err as { code?: unknown }).code;
  if (typeof direct === "string") return direct;
  const cause = (err as { cause?: unknown }).cause;
  if (cause && typeof cause === "object") {
    const nested = (cause as { code?: unknown }).code;
    if (typeof nested === "string") return nested;
  }
  return undefined;
}

function toUserActionError(err: unknown, fallback: string): string {
  const code = getPgCode(err);
  if (code === "23505") {
    return "Username atau email internal sudah digunakan oleh akun lain.";
  }
  if (code === "23503") {
    return "Akun masih terhubung dengan data pekerjaan atau riwayat. Gunakan Nonaktifkan Akun.";
  }
  if (err instanceof Error) {
    const msg = err.message.trim();
    if (/forbidden|not allowed|permission/i.test(msg)) {
      return "Izin Administrator ditolak oleh sistem autentikasi. Silakan muat ulang atau masuk kembali.";
    }
    if (/already exists|duplicate|unique/i.test(msg)) {
      return "Username atau email internal sudah digunakan oleh akun lain.";
    }
    if (/not found/i.test(msg)) {
      return "Pengguna tidak ditemukan.";
    }
    if (msg) return msg;
  }
  return fallback;
}

function revalidateUserSurfaces() {
  revalidatePath("/admin/users");
  revalidatePath("/", "layout");
}

export async function createUserAccountAction(data: {
  name: string;
  username: string;
  email?: string;
  password: string;
  role: UserRole;
}) {
  await requireAdminSession();

  const parsedRole = userRoleSchema.safeParse(data.role);
  if (!parsedRole.success) {
    return { ok: false as const, error: "Role pengguna tidak valid." };
  }
  const role = parsedRole.data;

  const name = data.name.trim();
  if (name.length < 2) {
    return { ok: false as const, error: "Nama minimal 2 karakter." };
  }

  const parsedUsername = usernameSchema.safeParse(data.username);
  if (!parsedUsername.success) {
    return {
      ok: false as const,
      error: parsedUsername.error.issues[0]?.message ?? "Username tidak valid.",
    };
  }
  const displayUname = parsedUsername.data;
  const uname = displayUname.toLowerCase();

  const rawEmail = data.email?.trim().toLowerCase();
  const email =
    rawEmail && rawEmail.includes("@")
      ? rawEmail
      : `${toInternalEmailSlug(uname)}@arsipku.local`;

  if (!data.password || data.password.length < 8) {
    return {
      ok: false as const,
      error: "Kata sandi minimal 8 karakter.",
    };
  }

  const existingUsername = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.username, uname))
    .limit(1);

  if (existingUsername[0]) {
    return {
      ok: false as const,
      error: "Username sudah digunakan di sistem.",
    };
  }

  const existingEmail = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.email, email))
    .limit(1);

  if (existingEmail[0]) {
    return {
      ok: false as const,
      error: "Akun dengan email internal tersebut sudah terdaftar.",
    };
  }

  try {
    const created = await auth.api.createUser({
      body: {
        name,
        email,
        password: data.password,
        role,
        data: {
          username: uname,
          displayUsername: displayUname,
        },
      },
    });

    revalidateUserSurfaces();
    return {
      ok: true as const,
      user: {
        id: created.user.id,
        name: created.user.name,
        username: uname,
        email: created.user.email,
        role,
        banned: false,
        createdAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      ok: false as const,
      error: toUserActionError(err, "Gagal membuat akun pengguna."),
    };
  }
}

export async function updateUserAccountAction(
  userId: string,
  data: { name: string; username?: string; role: UserRole }
) {
  const { user: currentAdmin } = await requireAdminSession();
  const parsedRole = userRoleSchema.safeParse(data.role);
  if (!parsedRole.success) {
    return { ok: false as const, error: "Role pengguna tidak valid." };
  }
  const name = data.name.trim();
  if (name.length < 2) {
    return { ok: false as const, error: "Nama minimal 2 karakter." };
  }

  if (currentAdmin.id === userId && parsedRole.data !== "admin") {
    return {
      ok: false as const,
      error: "Tidak dapat mengubah role akun Anda sendiri dari Admin.",
    };
  }

  const [existing] = await db
    .select({
      id: authUser.id,
      role: authUser.role,
      username: authUser.username,
    })
    .from(authUser)
    .where(eq(authUser.id, userId))
    .limit(1);

  if (!existing) {
    return { ok: false as const, error: "Pengguna tidak ditemukan." };
  }

  const updateSet: {
    name: string;
    role: UserRole;
    username?: string;
    displayUsername?: string;
    updatedAt: Date;
  } = {
    name,
    role: parsedRole.data,
    updatedAt: new Date(),
  };

  let nextUsername = existing.username ?? "";

  if (data.username !== undefined) {
    const parsedUsername = usernameSchema.safeParse(data.username);
    if (!parsedUsername.success) {
      return {
        ok: false as const,
        error:
          parsedUsername.error.issues[0]?.message ?? "Username tidak valid.",
      };
    }
    const displayUname = parsedUsername.data;
    const uname = displayUname.toLowerCase();
    const dup = await db
      .select({ id: authUser.id })
      .from(authUser)
      .where(and(eq(authUser.username, uname), ne(authUser.id, userId)))
      .limit(1);
    if (dup[0]) {
      return {
        ok: false as const,
        error: "Username sudah digunakan oleh akun lain.",
      };
    }
    updateSet.username = uname;
    updateSet.displayUsername = displayUname;
    nextUsername = uname;
  }

  try {
    await db.update(authUser).set(updateSet).where(eq(authUser.id, userId));

    // Jika role pengguna lain berubah, cabut sesi lamanya agar hak akses langsung diperbarui
    if (currentAdmin.id !== userId && existing.role !== parsedRole.data) {
      try {
        const hdrs = await headers();
        await auth.api.revokeUserSessions({
          headers: hdrs,
          body: { userId },
        });
      } catch {
        // Jangan gagalkan update user jika sesi sudah kosong/tidak aktif
      }
    }

    revalidateUserSurfaces();
    return {
      ok: true as const,
      user: {
        id: userId,
        name,
        username: nextUsername,
        role: parsedRole.data,
      },
    };
  } catch (err) {
    return {
      ok: false as const,
      error: toUserActionError(err, "Gagal memperbarui data pengguna."),
    };
  }
}

export async function toggleBanUserAccountAction(userId: string) {
  const { user } = await requireAdminSession();
  if (user.id === userId) {
    return {
      ok: false as const,
      error: "Tidak dapat menonaktifkan akun Anda sendiri.",
    };
  }

  const [target] = await db
    .select({ banned: authUser.banned })
    .from(authUser)
    .where(eq(authUser.id, userId))
    .limit(1);

  if (!target) {
    return { ok: false as const, error: "Pengguna tidak ditemukan." };
  }

  try {
    const hdrs = await headers();
    if (target.banned) {
      await auth.api.unbanUser({
        headers: hdrs,
        body: { userId },
      });
    } else {
      await auth.api.banUser({
        headers: hdrs,
        body: { userId, banReason: "Dinonaktifkan oleh Administrator" },
      });
    }

    revalidateUserSurfaces();
    return { ok: true as const, banned: !target.banned };
  } catch (err) {
    return {
      ok: false as const,
      error: toUserActionError(err, "Gagal mengubah status akun pengguna."),
    };
  }
}

export async function resetUserPasswordAction(
  userId: string,
  newPassword: string,
  revokeSessions = true
) {
  const { user: currentAdmin } = await requireAdminSession();
  if (!newPassword || newPassword.length < 8) {
    return { ok: false as const, error: "Password baru minimal 8 karakter." };
  }

  const [target] = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.id, userId))
    .limit(1);

  if (!target) {
    return { ok: false as const, error: "Pengguna tidak ditemukan." };
  }

  try {
    const hdrs = await headers();
    await auth.api.setUserPassword({
      headers: hdrs,
      body: { userId, newPassword },
    });

    if (revokeSessions && currentAdmin.id !== userId) {
      try {
        await auth.api.revokeUserSessions({
          headers: hdrs,
          body: { userId },
        });
      } catch {
        // Sesi mungkin tidak ada; reset sandi tetap dianggap berhasil
      }
    }

    revalidatePath("/admin/users");
    return { ok: true as const };
  } catch (err) {
    return {
      ok: false as const,
      error: toUserActionError(err, "Gagal mereset kata sandi pengguna."),
    };
  }
}

export async function deleteUserAccountAction(userId: string) {
  const { user: currentAdmin } = await requireAdminSession();
  if (currentAdmin.id === userId) {
    return {
      ok: false as const,
      error: "Tidak dapat menghapus akun Anda sendiri.",
    };
  }

  const [target] = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.id, userId))
    .limit(1);

  if (!target) {
    return { ok: false as const, error: "Pengguna tidak ditemukan." };
  }

  const [
    refPkj,
    refGambar,
    refDok,
    refKel,
    refRiwayat,
    refPengajuan,
    refNotifMasa,
  ] = await Promise.all([
    db
      .select({ id: pekerjaan.id })
      .from(pekerjaan)
      .where(or(eq(pekerjaan.createdBy, userId), eq(pekerjaan.updatedBy, userId)))
      .limit(1),
    db
      .select({ id: pekerjaanGambar.id })
      .from(pekerjaanGambar)
      .where(eq(pekerjaanGambar.uploadedBy, userId))
      .limit(1),
    db
      .select({ id: pekerjaanDokumentasi.id })
      .from(pekerjaanDokumentasi)
      .where(eq(pekerjaanDokumentasi.uploadedBy, userId))
      .limit(1),
    db
      .select({ id: pekerjaanDokumenKelengkapan.id })
      .from(pekerjaanDokumenKelengkapan)
      .where(eq(pekerjaanDokumenKelengkapan.uploadedBy, userId))
      .limit(1),
    db
      .select({ id: pekerjaanRiwayat.id })
      .from(pekerjaanRiwayat)
      .where(eq(pekerjaanRiwayat.changedBy, userId))
      .limit(1),
    db
      .select({ id: pengajuanPerubahan.id })
      .from(pengajuanPerubahan)
      .where(
        or(
          eq(pengajuanPerubahan.diajukanOleh, userId),
          eq(pengajuanPerubahan.ditinjauOleh, userId),
          eq(pengajuanPerubahan.adminEditedBy, userId)
        )
      )
      .limit(1),
    db
      .select({ id: notifikasiMasa.id })
      .from(notifikasiMasa)
      .where(eq(notifikasiMasa.readBy, userId))
      .limit(1),
  ]);

  if (
    refPkj[0] ||
    refGambar[0] ||
    refDok[0] ||
    refKel[0] ||
    refRiwayat[0] ||
    refPengajuan[0]
  ) {
    return {
      ok: false as const,
      error:
        "Akun sudah terhubung dengan data pekerjaan atau riwayat. Gunakan Nonaktifkan Akun.",
    };
  }

  try {
    if (refNotifMasa[0]) {
      await db
        .update(notifikasiMasa)
        .set({ readBy: null })
        .where(eq(notifikasiMasa.readBy, userId));
    }

    const hdrs = await headers();
    await auth.api.removeUser({
      headers: hdrs,
      body: { userId },
    });

    revalidateUserSurfaces();
    return { ok: true as const };
  } catch (err) {
    return {
      ok: false as const,
      error: toUserActionError(err, "Gagal menghapus akun pengguna."),
    };
  }
}
