"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { notifikasiMasa, pekerjaan } from "@/db/schema";
import { requireServerSession } from "@/lib/auth-server";
import { syncDeadlineNotifications } from "@/lib/db-queries";

export async function markNotificationReadAction(id: string) {
  const { user } = await requireServerSession();
  if (user.role === "observer") {
    return { ok: false as const, error: "Akses ditolak." };
  }

  const [notif] = await db
    .select({
      id: notifikasiMasa.id,
      createdBy: pekerjaan.createdBy,
    })
    .from(notifikasiMasa)
    .innerJoin(pekerjaan, eq(notifikasiMasa.pekerjaanId, pekerjaan.id))
    .where(eq(notifikasiMasa.id, id))
    .limit(1);

  if (!notif) {
    return { ok: false as const, error: "Notifikasi tidak ditemukan." };
  }

  if (user.role !== "admin" && notif.createdBy !== user.id) {
    return { ok: false as const, error: "Akses ditolak." };
  }

  await db
    .update(notifikasiMasa)
    .set({ isRead: true, readAt: new Date(), readBy: user.id })
    .where(eq(notifikasiMasa.id, id));

  revalidatePath("/notifikasi");
  revalidatePath("/dashboard");
  return { ok: true as const };
}

export async function markAllNotificationsReadAction() {
  const { user } = await requireServerSession();
  if (user.role === "observer") {
    return { ok: false as const, error: "Akses ditolak." };
  }

  if (user.role === "admin") {
    await db
      .update(notifikasiMasa)
      .set({ isRead: true, readAt: new Date(), readBy: user.id })
      .where(eq(notifikasiMasa.isRead, false));
  } else {
    const ownedIds = await db
      .select({ id: pekerjaan.id })
      .from(pekerjaan)
      .where(
        and(eq(pekerjaan.createdBy, user.id), isNull(pekerjaan.deletedAt))
      );

    if (ownedIds.length > 0) {
      await db
        .update(notifikasiMasa)
        .set({ isRead: true, readAt: new Date(), readBy: user.id })
        .where(
          and(
            eq(notifikasiMasa.isRead, false),
            inArray(
              notifikasiMasa.pekerjaanId,
              ownedIds.map((x) => x.id)
            )
          )
        );
    }
  }

  revalidatePath("/notifikasi");
  revalidatePath("/dashboard");
  return { ok: true as const };
}

export async function runDeadlineCheckAction() {
  const { user } = await requireServerSession();
  if (user.role === "observer") {
    return { ok: false as const, error: "Akses ditolak." };
  }
  const added = await syncDeadlineNotifications();
  revalidatePath("/notifikasi");
  revalidatePath("/dashboard");
  return { ok: true as const, added };
}
