import { describe, expect, it } from "vitest";
import {
  adminRole,
  getDefaultHomeRoute,
  normalizeUserRole,
  observerRole,
  operatorRole,
} from "@/lib/permissions";

describe("Better Auth RBAC roles", () => {
  it("grants observer monitoring read permission only", () => {
    expect(observerRole.authorize({ monitoring: ["read"] }).success).toBe(true);

    expect(observerRole.authorize({ pekerjaan: ["create"] }).success).toBe(false);
    expect(observerRole.authorize({ pekerjaan: ["read"] }).success).toBe(false);
    expect(observerRole.authorize({ pekerjaan: ["read_all"] }).success).toBe(false);
    expect(observerRole.authorize({ pekerjaan: ["update"] }).success).toBe(false);
    expect(observerRole.authorize({ pekerjaan: ["update_all"] }).success).toBe(false);
    expect(observerRole.authorize({ pekerjaan: ["delete"] }).success).toBe(false);
    expect(observerRole.authorize({ laporan: ["export_excel"] }).success).toBe(false);
    expect(observerRole.authorize({ laporan: ["export_pdf"] }).success).toBe(false);
    expect(observerRole.authorize({ notifikasi: ["read"] }).success).toBe(false);
    expect(observerRole.authorize({ pengaturan: ["manage"] }).success).toBe(false);
  });

  it("normalizes user roles with least-privilege fallback and resolves home routes", () => {
    expect(normalizeUserRole("admin")).toBe("admin");
    expect(normalizeUserRole("operator")).toBe("operator");
    expect(normalizeUserRole("observer")).toBe("observer");
    expect(normalizeUserRole(null)).toBe("observer");
    expect(normalizeUserRole(undefined)).toBe("observer");
    expect(normalizeUserRole("unknown")).toBe("observer");

    expect(getDefaultHomeRoute("admin")).toBe("/dashboard");
    expect(getDefaultHomeRoute("operator")).toBe("/pekerjaan");
    expect(getDefaultHomeRoute("observer")).toBe("/");
  });

  it("grants operator permissions to create and read pekerjaan and read notifikasi only (no update/delete)", () => {
    expect(operatorRole.authorize({ pekerjaan: ["create", "read"] }).success).toBe(true);
    expect(operatorRole.authorize({ notifikasi: ["read"] }).success).toBe(true);

    expect(operatorRole.authorize({ pekerjaan: ["update"] }).success).toBe(false);
    expect(operatorRole.authorize({ pekerjaan: ["update_all"] }).success).toBe(false);
    expect(operatorRole.authorize({ pekerjaan: ["delete"] }).success).toBe(false);
    expect(operatorRole.authorize({ pekerjaan: ["read_all"] }).success).toBe(false);
    expect(operatorRole.authorize({ laporan: ["export_excel"] }).success).toBe(false);
    expect(operatorRole.authorize({ laporan: ["export_pdf"] }).success).toBe(false);
    expect(operatorRole.authorize({ pengaturan: ["manage"] }).success).toBe(false);
  });

  it("grants admin full permissions across app resources and Better Auth user/session management", () => {
    expect(
      adminRole.authorize({
        pekerjaan: ["create", "read", "read_all", "update", "update_all", "delete"],
        monitoring: ["read"],
        laporan: ["export_excel", "export_pdf"],
        notifikasi: ["read", "manage"],
        pengaturan: ["manage"],
        user: ["create", "list", "set-role", "ban", "set-password", "update", "delete"],
        session: ["list", "revoke", "delete"],
      }).success
    ).toBe(true);

    expect(operatorRole.authorize({ user: ["ban"] }).success).toBe(false);
    expect(observerRole.authorize({ user: ["set-password"] }).success).toBe(false);
  });
});
