"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { pengaturan } from "@/db/schema";
import { requireAdminSession } from "@/lib/auth-server";
import { syncDeadlineNotifications } from "@/lib/db-queries";
import { pengaturanSchema } from "@/lib/validators/pekerjaan";
import type { PengaturanSistem } from "@/types/domain";

export async function updatePengaturanAction(next: PengaturanSistem) {
  await requireAdminSession();
  const parsed = pengaturanSchema.safeParse(next);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Pengaturan tidak valid.",
    };
  }

  await db
    .insert(pengaturan)
    .values({
      key: "sistem",
      value: parsed.data,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: pengaturan.key,
      set: {
        value: parsed.data,
        updatedAt: new Date(),
      },
    });

  await syncDeadlineNotifications();
  revalidatePath("/");
  revalidatePath("/data-pekerjaan");
  revalidatePath("/admin/pengaturan");
  revalidatePath("/dashboard");
  revalidatePath("/pekerjaan");
  revalidatePath("/notifikasi");

  return { ok: true as const };
}
