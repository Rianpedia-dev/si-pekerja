import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRevalidatePath,
  mockHeaders,
  mockRequireServerSession,
  mockRequireAdminSession,
  mockUserHasPermission,
  mockCreateUser,
  mockBanUser,
  mockUnbanUser,
  mockSetUserPassword,
  mockRevokeUserSessions,
  mockRemoveUser,
  mockSyncDeadlineNotifications,
  mockGetPengaturanSistem,
  mockSelectQueue,
  mockInsertCalls,
  mockUpdateCalls,
  mockDeleteCalls,
  mockInsertReturningQueue,
} = vi.hoisted(() => ({
  mockRevalidatePath: vi.fn(),
  mockHeaders: vi.fn(async () => new Headers()),
  mockRequireServerSession: vi.fn(),
  mockRequireAdminSession: vi.fn(),
  mockUserHasPermission: vi.fn(),
  mockCreateUser: vi.fn(),
  mockBanUser: vi.fn(),
  mockUnbanUser: vi.fn(),
  mockSetUserPassword: vi.fn(),
  mockRevokeUserSessions: vi.fn(),
  mockRemoveUser: vi.fn(),
  mockSyncDeadlineNotifications: vi.fn(async () => 1),
  mockGetPengaturanSistem: vi.fn(async () => ({
    thresholdPeringatan: 7,
    thresholdKritis: 3,
    highlightBarisKritis: true,
    kopNamaInstansi: "PEMDA",
    kopSubjudul: "Laporan",
    kopAlamat: "Jl. Merdeka",
    kopKota: "Jakarta",
    kopNamaPejabat: "Budi",
    kopJabatanPejabat: "Kepala",
    kopNipPejabat: "123",
    prefixNomorOtomatis: "PKJ-2026-",
    prefixNomorPbj: "PBJ-2026-",
    prefixNomorRehab: "RHN-2026-",
  })),
  mockSelectQueue: [] as unknown[][],
  mockInsertCalls: [] as { table: unknown; values: unknown }[],
  mockUpdateCalls: [] as { table: unknown; values: unknown }[],
  mockDeleteCalls: [] as { table: unknown }[],
  mockInsertReturningQueue: [] as unknown[][],
}));

vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock("next/headers", () => ({
  headers: mockHeaders,
}));

vi.mock("@/lib/auth-server", () => ({
  requireServerSession: mockRequireServerSession,
  requireAdminSession: mockRequireAdminSession,
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      userHasPermission: mockUserHasPermission,
      createUser: mockCreateUser,
      banUser: mockBanUser,
      unbanUser: mockUnbanUser,
      setUserPassword: mockSetUserPassword,
      revokeUserSessions: mockRevokeUserSessions,
      removeUser: mockRemoveUser,
    },
  },
}));

vi.mock("@/lib/db-queries", () => ({
  getPengaturanSistem: mockGetPengaturanSistem,
  syncDeadlineNotifications: mockSyncDeadlineNotifications,
}));

function makeSelectChain(result: unknown[]) {
  const chain: Record<string, unknown> = {
    from: () => chain,
    innerJoin: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: () => Promise.resolve(result),
    then: (resolve: (v: unknown[]) => unknown) => Promise.resolve(result).then(resolve),
  };
  return chain;
}

vi.mock("@/db", () => ({
  db: {
    select: () => {
      const next = mockSelectQueue.shift() ?? [];
      return makeSelectChain(next);
    },
    insert: (table: unknown) => ({
      values: (values: unknown) => {
        mockInsertCalls.push({ table, values });
        const returningData = mockInsertReturningQueue.shift() ?? [];
        const obj = {
          returning: async () => returningData,
          onConflictDoUpdate: async () => returningData,
          onConflictDoNothing: () => obj,
          then: (resolve: (v: unknown) => unknown) => Promise.resolve(returningData).then(resolve),
        };
        return obj;
      },
    }),
    update: (table: unknown) => ({
      set: (values: unknown) => ({
        where: async () => {
          mockUpdateCalls.push({ table, values });
          return [];
        },
      }),
    }),
    delete: (table: unknown) => ({
      where: async () => {
        mockDeleteCalls.push({ table });
        return [];
      },
    }),
  },
}));

import {
  createPekerjaanAction,
  deletePekerjaanAction,
  generateNextNomorAction,
  quickUpdateProgresAction,
  updatePekerjaanAction,
} from "@/actions/pekerjaan.actions";
import {
  createInstansiAction,
  createPerusahaanAction,
  deleteInstansiAction,
  deletePerusahaanAction,
} from "@/actions/master.actions";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  runDeadlineCheckAction,
} from "@/actions/notifikasi.actions";
import { updatePengaturanAction } from "@/actions/pengaturan.actions";
import {
  createUserAccountAction,
  deleteUserAccountAction,
  resetUserPasswordAction,
  toggleBanUserAccountAction,
  updateUserAccountAction,
} from "@/actions/users.actions";

const adminSession = {
  sessionId: "sess-1",
  user: {
    id: "usr-admin-1",
    name: "Budi",
    email: "admin@sipekerja.go.id",
    role: "admin" as const,
    banned: false,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
};

const operatorSession = {
  sessionId: "sess-2",
  user: {
    id: "usr-op-1",
    name: "Rina",
    email: "operator@sipekerja.go.id",
    role: "operator" as const,
    banned: false,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
};

const observerSession = {
  sessionId: "sess-3",
  user: {
    id: "usr-obs-1",
    name: "Observer",
    email: "observer@sipekerja.go.id",
    role: "observer" as const,
    banned: false,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
};

const validUuid1 = "019535d9-3df7-79fb-b466-fa907fa17f9e";
const validUuid2 = "019535d9-3df7-79fb-b466-fa907fa17f9f";

describe("Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSelectQueue.length = 0;
    mockInsertCalls.length = 0;
    mockUpdateCalls.length = 0;
    mockDeleteCalls.length = 0;
    mockInsertReturningQueue.length = 0;
    mockRequireServerSession.mockResolvedValue(adminSession);
    mockRequireAdminSession.mockResolvedValue(adminSession);
    mockUserHasPermission.mockResolvedValue({ success: true });
  });

  describe("pekerjaan.actions", () => {
    it("generates next sequential nomer with prefix per kategori", async () => {
      mockSelectQueue.push([
        { nomer: "PKJ-2026-004" },
        { nomer: "PKJ-2026-014" },
        { nomer: "OTHER-99" },
      ]);
      const next = await generateNextNomorAction();
      expect(next).toBe("PKJ-2026-015");

      mockSelectQueue.push([{ nomer: "PBJ-2026-003" }]);
      expect(await generateNextNomorAction("PENGADAAN_BARANG_JASA")).toBe(
        "PBJ-2026-004"
      );

      mockSelectQueue.push([{ nomer: "RHN-2026-007" }]);
      expect(await generateNextNomorAction("REHAB_RENOVASI")).toBe(
        "RHN-2026-008"
      );
    });

    it("rejects duplicate nomer when creating pekerjaan", async () => {
      mockSelectQueue.push([{ id: "existing-id" }]);
      const res = await createPekerjaanAction({
        kategori: "PENGADAAN_BARANG_JASA",
        nomer: "PKJ-2026-001",
        namaPekerjaan: "Pekerjaan Uji",
        instansiId: validUuid1,
        perusahaanId: validUuid2,
        rabNominal: 100000,
        nilaiKontrak: 95000,
        masaMulai: "2026-01-01",
        masaSelesai: "2026-02-01",
        bobotProgres: 20,
        status: "BERJALAN",
        keterangan: "",
        gambar: [],
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error).toContain("sudah digunakan");
    });

    it("creates pekerjaan, images, history log, and syncs deadline notifications", async () => {
      mockSelectQueue.push([]); // no duplicate nomer
      mockInsertReturningQueue.push([{ id: "pkj-new-1" }]); // insert pekerjaan returning
      mockInsertReturningQueue.push([]); // insert gambar
      mockInsertReturningQueue.push([]); // insert riwayat

      const res = await createPekerjaanAction({
        kategori: "REHAB_RENOVASI",
        nomer: "RHN-2026-099",
        namaPekerjaan: "Pembangunan Gedung Arsip",
        instansiId: validUuid1,
        perusahaanId: validUuid2,
        rabNominal: 500_000_000,
        nilaiKontrak: 490_000_000,
        masaMulai: "2026-01-01",
        masaSelesai: "2026-03-01",
        bobotProgres: 15,
        status: "BERJALAN",
        keterangan: "Awal",
        gambar: [
          {
            id: "g-1",
            fileUrl: "/api/files/images/a.jpg",
            fileName: "a.jpg",
            mimeType: "image/jpeg",
            fileSize: 2048,
            caption: "Foto 1",
            urutan: 1,
            uploadedBy: "usr-admin-1",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      });

      expect(res).toEqual({ ok: true, id: "pkj-new-1" });
      expect(mockInsertCalls).toHaveLength(3); // pekerjaan + gambar + riwayat
      expect(mockSyncDeadlineNotifications).toHaveBeenCalledTimes(1);
    });

    it("blocks operator from updating any pekerjaan and directs them to contact Admin", async () => {
      mockRequireServerSession.mockResolvedValue(operatorSession);

      const res = await updatePekerjaanAction(validUuid1, {
        kategori: "PENGADAAN_BARANG_JASA",
        nomer: "PKJ-2026-001",
        namaPekerjaan: "Edit Uji",
        instansiId: validUuid1,
        perusahaanId: validUuid2,
        nomorSpk: "SPK/001/2026",
        rabNominal: 1000,
        nilaiKontrak: 1000,
        masaMulai: "2026-01-01",
        masaSelesai: "2026-02-01",
        bobotProgres: 50,
        status: "BERJALAN",
        keterangan: "",
        gambar: [],
      });

      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error).toContain("hubungi Administrator");
    });

    it("blocks operator from quick-updating progress and directs them to contact Admin", async () => {
      mockRequireServerSession.mockResolvedValue(operatorSession);

      const res = await quickUpdateProgresAction({
        id: validUuid1,
        bobotBaru: 80,
        statusBaru: "BERJALAN",
        catatan: "Coba ubah",
      });

      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error).toContain("hubungi Administrator");
    });

    it("updates quick progress and appends riwayat", async () => {
      mockSelectQueue.push([
        {
          id: validUuid1,
          createdBy: "usr-admin-1",
          bobotProgres: "40.00",
          status: "BERJALAN",
        },
      ]);
      mockInsertReturningQueue.push([]);

      const res = await quickUpdateProgresAction({
        id: validUuid1,
        bobotBaru: 100,
        statusBaru: "SELESAI",
        catatan: "Selesai semua",
      });

      expect(res.ok).toBe(true);
      expect(mockUpdateCalls).toHaveLength(1);
      expect(mockInsertCalls).toHaveLength(1);
      expect(mockSyncDeadlineNotifications).toHaveBeenCalled();
    });

    it("restricts soft delete to admin role only", async () => {
      mockRequireServerSession.mockResolvedValue(operatorSession);
      mockUserHasPermission.mockResolvedValue({ success: false });

      const denied = await deletePekerjaanAction(validUuid1);
      expect(denied.ok).toBe(false);

      mockRequireServerSession.mockResolvedValue(adminSession);
      mockUserHasPermission.mockResolvedValue({ success: true });
      const allowed = await deletePekerjaanAction(validUuid1);
      expect(allowed.ok).toBe(true);
      expect(mockUpdateCalls).toHaveLength(1);
    });
  });

  describe("master.actions", () => {
    it("creates instansi and prevents deleting when still referenced", async () => {
      mockSelectQueue.push([]); // not duplicate
      mockInsertReturningQueue.push([
        { id: validUuid1, nama: "Dinas Perhubungan", kode: "DISHUB", createdAt: new Date("2026-01-01") },
      ]);
      const created = await createInstansiAction("Dinas Perhubungan", "dishub");
      expect(created.ok).toBe(true);

      mockSelectQueue.push([{ id: "pkj-1" }]); // in use
      const delDenied = await deleteInstansiAction(validUuid1);
      expect(delDenied.ok).toBe(false);

      mockSelectQueue.push([]); // not in use
      const delOk = await deleteInstansiAction(validUuid1);
      expect(delOk.ok).toBe(true);
      expect(mockDeleteCalls).toHaveLength(1);
    });

    it("creates and deletes perusahaan cleanly", async () => {
      mockSelectQueue.push([]);
      mockInsertReturningQueue.push([
        {
          id: validUuid2,
          nama: "PT Maju Jaya",
          kontak: "021-1234",
          alamat: "Jakarta",
          createdAt: new Date("2026-01-01"),
        },
      ]);
      const created = await createPerusahaanAction("PT Maju Jaya", "021-1234", "Jakarta");
      expect(created.ok).toBe(true);

      mockSelectQueue.push([]);
      const delOk = await deletePerusahaanAction(validUuid2);
      expect(delOk.ok).toBe(true);
    });
  });

  describe("notifikasi.actions", () => {
    it("blocks operator from marking another user's notification read", async () => {
      mockRequireServerSession.mockResolvedValue(operatorSession);
      mockSelectQueue.push([{ id: "notif-1", createdBy: "usr-other" }]);

      const res = await markNotificationReadAction("notif-1");
      expect(res.ok).toBe(false);
    });

    it("marks all notifications read and triggers deadline check", async () => {
      const allRes = await markAllNotificationsReadAction();
      expect(allRes.ok).toBe(true);
      expect(mockUpdateCalls).toHaveLength(2);

      const checkRes = await runDeadlineCheckAction();
      expect(checkRes).toEqual({ ok: true, added: 1 });
    });
  });

  describe("pengaturan.actions", () => {
    it("validates threshold order and persists settings", async () => {
      const invalid = await updatePengaturanAction({
        thresholdPeringatan: 5,
        thresholdKritis: 5,
        highlightBarisKritis: true,
        kopNamaInstansi: "PEMDA",
        kopSubjudul: "Laporan",
        kopAlamat: "Jl. Merdeka",
        kopKota: "Jakarta",
        kopNamaPejabat: "Budi",
        kopJabatanPejabat: "Kepala",
        kopNipPejabat: "123",
        prefixNomorOtomatis: "PKJ-2026-",
      });
      expect(invalid.ok).toBe(false);

      mockInsertReturningQueue.push([]);
      const valid = await updatePengaturanAction({
        thresholdPeringatan: 10,
        thresholdKritis: 3,
        highlightBarisKritis: true,
        kopNamaInstansi: "PEMDA",
        kopSubjudul: "Laporan",
        kopAlamat: "Jl. Merdeka",
        kopKota: "Jakarta",
        kopNamaPejabat: "Budi",
        kopJabatanPejabat: "Kepala",
        kopNipPejabat: "123",
        prefixNomorOtomatis: "PKJ-2026-",
      });
      expect(valid.ok).toBe(true);
      expect(mockSyncDeadlineNotifications).toHaveBeenCalled();
    });
  });

  describe("users.actions", () => {
    it("validates username format, password length, duplicate username, and creates user via Better Auth", async () => {
      const badUsername = await createUserAccountAction({
        name: "Siti",
        username: "a b",
        password: "Password123!",
        role: "operator",
      });
      expect(badUsername.ok).toBe(false);

      const shortPass = await createUserAccountAction({
        name: "Siti",
        username: "siti",
        password: "123",
        role: "operator",
      });
      expect(shortPass.ok).toBe(false);

      mockSelectQueue.push([{ id: "existing" }]);
      const dupUsername = await createUserAccountAction({
        name: "Siti",
        username: "siti",
        password: "Password123!",
        role: "operator",
      });
      expect(dupUsername.ok).toBe(false);

      mockSelectQueue.push([], []);
      mockCreateUser.mockResolvedValue({
        user: {
          id: "usr-new",
          name: "Siti",
          username: "siti",
          email: "siti@arsipku.local",
        },
      });
      const created = await createUserAccountAction({
        name: "Siti",
        username: "siti",
        password: "Password123!",
        role: "operator",
      });
      expect(created.ok).toBe(true);
      expect(mockCreateUser).toHaveBeenCalledTimes(1);
      expect(mockCreateUser).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            email: "siti@arsipku.local",
            data: { username: "siti", displayUsername: "siti" },
          }),
        })
      );
    });

    it("prevents admin from banning/demoting/deleting self, handles actions, revokes sessions, and deletes unreferenced accounts", async () => {
      const selfBan = await toggleBanUserAccountAction("usr-admin-1");
      expect(selfBan.ok).toBe(false);

      const selfDemote = await updateUserAccountAction("usr-admin-1", {
        name: "Budi",
        username: "admin",
        role: "operator",
      });
      expect(selfDemote.ok).toBe(false);

      const selfDelete = await deleteUserAccountAction("usr-admin-1");
      expect(selfDelete.ok).toBe(false);

      mockSelectQueue.push([{ banned: false }]);
      const banRes = await toggleBanUserAccountAction("usr-op-1");
      expect(banRes).toEqual({ ok: true, banned: true });
      expect(mockBanUser).toHaveBeenCalled();

      mockSelectQueue.push([{ banned: true }]);
      const unbanRes = await toggleBanUserAccountAction("usr-op-1");
      expect(unbanRes).toEqual({ ok: true, banned: false });
      expect(mockUnbanUser).toHaveBeenCalled();

      mockSelectQueue.push([{ banned: false }]);
      mockBanUser.mockRejectedValueOnce(new Error("FORBIDDEN"));
      const banErr = await toggleBanUserAccountAction("usr-op-1");
      expect(banErr.ok).toBe(false);

      // Update role user lain -> mencabut sesi lama
      mockSelectQueue.push([{ id: "usr-op-1", role: "operator", username: "operator" }], []);
      const updateRes = await updateUserAccountAction("usr-op-1", {
        name: "Rina Updated",
        username: "rina.updated",
        role: "admin",
      });
      expect(updateRes.ok).toBe(true);
      expect(mockRevokeUserSessions).toHaveBeenCalledWith(
        expect.objectContaining({ body: { userId: "usr-op-1" } })
      );

      // Reset password -> cek user ada + cabut sesi lama
      mockSelectQueue.push([{ id: "usr-op-1" }]);
      const resetRes = await resetUserPasswordAction("usr-op-1", "NewPass123!");
      expect(resetRes.ok).toBe(true);
      expect(mockSetUserPassword).toHaveBeenCalled();

      // Hapus user dengan relasi data -> ditolak
      mockSelectQueue.push(
        [{ id: "usr-op-1" }],
        [{ id: "pkj-1" }],
        [],
        [],
        [],
        [],
        [],
        []
      );
      const delBlocked = await deleteUserAccountAction("usr-op-1");
      expect(delBlocked.ok).toBe(false);
      expect(mockRemoveUser).not.toHaveBeenCalled();

      // Hapus user bersih tanpa relasi data -> berhasil via Better Auth removeUser
      mockSelectQueue.push(
        [{ id: "usr-test" }],
        [],
        [],
        [],
        [],
        [],
        [],
        []
      );
      const delOk = await deleteUserAccountAction("usr-test");
      expect(delOk.ok).toBe(true);
      expect(mockRemoveUser).toHaveBeenCalledWith(
        expect.objectContaining({ body: { userId: "usr-test" } })
      );
    });
  });

  describe("observer RBAC restrictions", () => {
    it("blocks observer across mutating and internal server actions", async () => {
      mockRequireServerSession.mockResolvedValue(observerSession);

      await expect(generateNextNomorAction()).rejects.toThrow("FORBIDDEN");

      const createPkj = await createPekerjaanAction({
        kategori: "PENGADAAN_BARANG_JASA",
        nomer: "PKJ-2026-999",
        namaPekerjaan: "Tes Observer",
        instansiId: validUuid1,
        perusahaanId: validUuid2,
        rabNominal: 1000,
        nilaiKontrak: 1000,
        masaMulai: "2026-01-01",
        masaSelesai: "2026-02-01",
        bobotProgres: 0,
        status: "DRAFT",
        keterangan: "",
        gambar: [],
      });
      expect(createPkj.ok).toBe(false);

      const updatePkj = await updatePekerjaanAction(validUuid1, {
        kategori: "PENGADAAN_BARANG_JASA",
        nomer: "PKJ-2026-999",
        namaPekerjaan: "Tes Observer",
        instansiId: validUuid1,
        perusahaanId: validUuid2,
        rabNominal: 1000,
        nilaiKontrak: 1000,
        masaMulai: "2026-01-01",
        masaSelesai: "2026-02-01",
        bobotProgres: 0,
        status: "DRAFT",
        keterangan: "",
        gambar: [],
      });
      expect(updatePkj.ok).toBe(false);

      const quickRes = await quickUpdateProgresAction({
        id: validUuid1,
        bobotBaru: 50,
        statusBaru: "BERJALAN",
        catatan: "Coba",
      });
      expect(quickRes.ok).toBe(false);

      mockUserHasPermission.mockResolvedValue({ success: false });
      const delRes = await deletePekerjaanAction(validUuid1);
      expect(delRes.ok).toBe(false);

      const insRes = await createInstansiAction("Dinas Baru", "DB");
      expect(insRes.ok).toBe(false);

      const perRes = await createPerusahaanAction("PT Baru", "021", "Jakarta");
      expect(perRes.ok).toBe(false);

      const notifRead = await markNotificationReadAction("notif-1");
      expect(notifRead.ok).toBe(false);

      const notifAll = await markAllNotificationsReadAction();
      expect(notifAll.ok).toBe(false);

      const deadlineCheck = await runDeadlineCheckAction();
      expect(deadlineCheck.ok).toBe(false);
    });
  });
});
