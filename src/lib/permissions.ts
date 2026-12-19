import { createAccessControl } from "better-auth/plugins/access";

export const statement = {
  pekerjaan: ["create", "read", "read_all", "update", "update_all", "delete"],
  laporan: ["export_excel", "export_pdf"],
  notifikasi: ["read", "manage"],
  pengaturan: ["manage"],
} as const;

export const ac = createAccessControl(statement);

export const operatorRole = ac.newRole({
  pekerjaan: ["create", "read", "update"],
  notifikasi: ["read"],
});

export const adminRole = ac.newRole({
  pekerjaan: ["create", "read", "read_all", "update", "update_all", "delete"],
  laporan: ["export_excel", "export_pdf"],
  notifikasi: ["read", "manage"],
  pengaturan: ["manage"],
});
