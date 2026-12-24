import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";
import type { UserRole } from "@/types/domain";

export const statement = {
  ...defaultStatements,
  pekerjaan: ["create", "read", "read_all", "update", "update_all", "delete"],
  monitoring: ["read"],
  laporan: ["export_excel", "export_pdf"],
  notifikasi: ["read", "manage"],
  pengaturan: ["manage"],
} as const;

export const ac = createAccessControl(statement);

export const observerRole = ac.newRole({
  monitoring: ["read"],
});

export const operatorRole = ac.newRole({
  pekerjaan: ["create", "read"],
  notifikasi: ["read"],
});

export const adminRole = ac.newRole({
  ...adminAc.statements,
  pekerjaan: ["create", "read", "read_all", "update", "update_all", "delete"],
  monitoring: ["read"],
  laporan: ["export_excel", "export_pdf"],
  notifikasi: ["read", "manage"],
  pengaturan: ["manage"],
});

/**
 * Normalisasi nilai role dari database/session ke union UserRole.
 * Menggunakan least-privilege fallback ("observer") bila nilai tidak dikenal.
 */
export function normalizeUserRole(role?: string | null): UserRole {
  if (role === "admin") return "admin";
  if (role === "operator") return "operator";
  return "observer";
}

export function getDefaultHomeRoute(role: UserRole): string {
  if (role === "admin") return "/dashboard";
  if (role === "operator") return "/pekerjaan";
  return "/";
}
