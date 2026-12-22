import { describe, expect, it } from "vitest";
import { adminRole, operatorRole } from "@/lib/permissions";

describe("Better Auth RBAC roles", () => {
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

  it("grants admin full permissions across pekerjaan, laporan, notifikasi, and pengaturan", () => {
    expect(
      adminRole.authorize({
        pekerjaan: ["create", "read", "read_all", "update", "update_all", "delete"],
        laporan: ["export_excel", "export_pdf"],
        notifikasi: ["read", "manage"],
        pengaturan: ["manage"],
      }).success
    ).toBe(true);
  });
});
