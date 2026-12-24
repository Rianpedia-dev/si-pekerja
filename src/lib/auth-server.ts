import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { normalizeUserRole } from "@/lib/permissions";
import type { UserAccount } from "@/types/domain";

export interface SessionContext {
  user: UserAccount;
  sessionId: string;
}

export async function getServerSession(): Promise<SessionContext | null> {
  const res = await auth.api.getSession({
    headers: await headers(),
  });
  if (!res?.user || !res?.session) return null;

  const u = res.user as {
    id: string;
    name: string;
    username?: string | null;
    email: string;
    role?: string | null;
    banned?: boolean | null;
    createdAt?: Date | string;
  };

  if (u.banned) return null;

  const role = normalizeUserRole(u.role);

  return {
    sessionId: res.session.id,
    user: {
      id: u.id,
      name: u.name,
      username: u.username ?? "",
      email: u.email,
      role,
      banned: Boolean(u.banned),
      createdAt:
        u.createdAt instanceof Date
          ? u.createdAt.toISOString()
          : String(u.createdAt ?? new Date().toISOString()),
    },
  };
}

export async function requireServerSession(): Promise<SessionContext> {
  const ctx = await getServerSession();
  if (!ctx) {
    redirect("/login");
  }
  return ctx;
}

export async function requireAdminSession(): Promise<SessionContext> {
  const ctx = await requireServerSession();
  if (ctx.user.role !== "admin") {
    throw new Error("FORBIDDEN: Akses khusus Administrator.");
  }
  return ctx;
}
