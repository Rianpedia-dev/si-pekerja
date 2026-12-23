"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { user as authUser } from "@/db/auth-schema";
import { auth } from "@/lib/auth";
import { requireAdminSession } from "@/lib/auth-server";
import type { UserRole } from "@/types/domain";

const userRoleSchema = z.enum(["admin", "operator", "observer"]);

export async function createUserAccountAction(data: {
  name: string;
  email: string;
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
  const email = data.email.trim().toLowerCase();
  if (name.length < 2 || !email.includes("@")) {
    return { ok: false as const, error: "Nama dan email wajib valid." };
  }
  if (!data.password || data.password.length < 8) {
    return {
      ok: false as const,
      error: "Kata sandi minimal 8 karakter.",
    };
  }

  const existing = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.email, email))
    .limit(1);

  if (existing[0]) {
    return { ok: false as const, error: "Email sudah terdaftar di sistem." };
  }

  try {
    const created = await auth.api.createUser({
      body: {
        name,
        email,
        password: data.password,
        role,
      },
    });

    revalidatePath("/admin/users");
    return {
      ok: true as const,
      user: {
        id: created.user.id,
        name: created.user.name,
        email: created.user.email,
        role,
        banned: false,
        createdAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error ? err.message : "Gagal membuat akun pengguna.",
    };
  }
}

export async function updateUserAccountAction(
  userId: string,
  data: { name: string; role: UserRole }
) {
  await requireAdminSession();
  const parsedRole = userRoleSchema.safeParse(data.role);
  if (!parsedRole.success) {
    return { ok: false as const, error: "Role pengguna tidak valid." };
  }
  const name = data.name.trim();
  if (name.length < 2) {
    return { ok: false as const, error: "Nama minimal 2 karakter." };
  }

  await db
    .update(authUser)
    .set({ name, role: parsedRole.data, updatedAt: new Date() })
    .where(eq(authUser.id, userId));

  revalidatePath("/admin/users");
  return { ok: true as const };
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

  revalidatePath("/admin/users");
  return { ok: true as const, banned: !target.banned };
}

export async function resetUserPasswordAction(
  userId: string,
  newPassword: string
) {
  await requireAdminSession();
  if (!newPassword || newPassword.length < 8) {
    return { ok: false as const, error: "Password baru minimal 8 karakter." };
  }

  const hdrs = await headers();
  await auth.api.setUserPassword({
    headers: hdrs,
    body: { userId, newPassword },
  });

  return { ok: true as const };
}
