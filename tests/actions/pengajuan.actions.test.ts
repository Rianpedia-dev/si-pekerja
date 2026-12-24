import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRevalidatePath,
  mockRequireServerSession,
  mockSyncDeadlineNotifications,
  mockSelectQueue,
  mockInsertCalls,
  mockUpdateCalls,
  mockDeleteCalls,
  mockInsertReturningQueue,
  mockUpdateReturningQueue,
  txState,
} = vi.hoisted(() => ({
  mockRevalidatePath: vi.fn(),
  mockRequireServerSession: vi.fn(),
  mockSyncDeadlineNotifications: vi.fn(async () => 1),
  mockSelectQueue: [] as unknown[][],
  mockInsertCalls: [] as { table: unknown; values: unknown; inTx: boolean }[],
  mockUpdateCalls: [] as { table: unknown; values: unknown; inTx: boolean }[],
  mockDeleteCalls: [] as { table: unknown; inTx: boolean }[],
  mockInsertReturningQueue: [] as unknown[][],
  mockUpdateReturningQueue: [] as unknown[][],
  txState: { inTx: false, calls: 0 },
}));

vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock("@/lib/auth-server", () => ({
  requireServerSession: mockRequireServerSession,
}));

vi.mock("@/lib/db-queries", () => ({
  syncDeadlineNotifications: mockSyncDeadlineNotifications,
}));

function makeSelectChain(result: unknown[]) {
  const chain: Record<string, unknown> = {
    from: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: () => Promise.resolve(result),
    then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(result).then(resolve),
  };
  return chain;
}

vi.mock("@/db", () => ({
  db: {
    select: () => makeSelectChain(mockSelectQueue.shift() ?? []),
    insert: (table: unknown) => ({
      values: (values: unknown) => {
        mockInsertCalls.push({ table, values, inTx: txState.inTx });
        const returningData = mockInsertReturningQueue.shift() ?? [{ id: "pengajuan-1" }];
        return {
          returning: async () => returningData,
          then: (resolve: (value: unknown) => unknown) =>
            Promise.resolve(returningData).then(resolve),
        };
      },
    }),
    update: (table: unknown) => ({
      set: (values: unknown) => ({
        where: () => {
          mockUpdateCalls.push({ table, values, inTx: txState.inTx });
          const rows = mockUpdateReturningQueue.shift() ?? [{ id: "updated-1" }];
          return {
            returning: async () => rows,
            then: (resolve: (value: unknown[]) => unknown) =>
              Promise.resolve(rows).then(resolve),
          };
        },
      }),
    }),
    delete: (table: unknown) => ({
      where: async () => {
        mockDeleteCalls.push({ table, inTx: txState.inTx });
        return [];
      },
    }),
    transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      txState.calls += 1;
      txState.inTx = true;
      try {
        const { db } = await import("@/db");
        return await fn(db);
      } finally {
        txState.inTx = false;
      }
    },
  },
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
    txState.calls += 1;
    txState.inTx = true;
    try {
      const { db } = await import("@/db");
      return await fn(db);
    } finally {
      txState.inTx = false;
    }
  },
}));

import {
  pekerjaan,
  pekerjaanDokumenKelengkapan,
  pekerjaanDokumentasi,
  pekerjaanGambar,
  pekerjaanRiwayat,
  pengajuanPerubahan,
} from "@/db/schema";
import {
  approvePengajuanAction,
  cancelPengajuanAction,
  createPengajuanHapusAction,
  createPengajuanUbahAction,
  rejectPengajuanAction,
} from "@/actions/pengajuan.actions";
import type { PekerjaanInput } from "@/types/domain";

const pekerjaanId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const instansiId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const perusahaanId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const pengajuanId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

function operator(id = "op-1") {
  mockRequireServerSession.mockResolvedValue({
    user: {
      id,
      name: "Rina",
      email: "rina@example.com",
      role: "operator",
      banned: false,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  });
}

function admin() {
  mockRequireServerSession.mockResolvedValue({
    user: {
      id: "admin-1",
      name: "Budi",
      email: "admin@example.com",
      role: "admin",
      banned: false,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  });
}

function job(createdBy = "op-1") {
  return {
    id: pekerjaanId,
    kategori: "PENGADAAN_BARANG_JASA",
    nomer: "PBJ-2026-001",
    namaPekerjaan: "Pengadaan Server",
    instansiId,
    perusahaanId,
    nomorSpk: null,
    rabNominal: "1000000.00",
    rabFileName: null,
    rabFileUrl: null,
    dokumentasiFileName: null,
    dokumentasiFileUrl: null,
    nilaiKontrak: "1000000.00",
    masaMulai: "2026-01-01",
    masaSelesai: "2026-02-01",
    bobotProgres: "10.00",
    status: "BERJALAN",
    keterangan: "",
    createdBy,
    updatedBy: createdBy,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    deletedAt: null,
  };
}

function usulan(overrides: Partial<PekerjaanInput> = {}): PekerjaanInput {
  return {
    kategori: "PENGADAAN_BARANG_JASA",
    nomer: "PBJ-2026-001",
    namaPekerjaan: "Pengadaan Server",
    instansiId,
    perusahaanId,
    nomorSpk: null,
    rabNominal: 1_000_000,
    rabFileName: null,
    rabFileUrl: null,
    dokumentasiFileName: null,
    dokumentasiFileUrl: null,
    nilaiKontrak: 2_000_000,
    masaMulai: "2026-01-01",
    masaSelesai: "2026-02-01",
    bobotProgres: 10,
    status: "BERJALAN",
    keterangan: "",
    gambar: [],
    ...overrides,
  };
}

function pendingRow(overrides: Record<string, unknown> = {}) {
  return {
    id: pengajuanId,
    pekerjaanId,
    tipe: "UBAH",
    status: "MENUNGGU",
    diajukanOleh: "op-1",
    alasanPengajuan: "Revisi nilai kontrak sesuai adendum",
    dataSebelum: usulan({ nilaiKontrak: 1_000_000 }),
    dataUsulan: usulan(),
    daftarPerubahan: [],
    baseUpdatedAt: new Date("2026-12-01T00:00:00.000Z"),
    ditinjauOleh: null,
    catatanAdmin: "",
    ditinjauAt: null,
    createdAt: new Date("2026-12-02T00:00:00.000Z"),
    updatedAt: new Date("2026-12-02T00:00:00.000Z"),
    ...overrides,
  };
}

describe("pengajuan actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSelectQueue.length = 0;
    mockInsertCalls.length = 0;
    mockUpdateCalls.length = 0;
    mockDeleteCalls.length = 0;
    mockInsertReturningQueue.length = 0;
    mockUpdateReturningQueue.length = 0;
    txState.inTx = false;
    txState.calls = 0;
    operator();
  });

  it("menolak operator yang bukan pemilik", async () => {
    mockSelectQueue.push([job("orang-lain")]);
    const res = await createPengajuanUbahAction({
      pekerjaanId,
      alasanPengajuan: "Revisi nilai kontrak",
      dataUsulan: usulan(),
    });
    expect(res.ok).toBe(false);
    expect(mockInsertCalls).toHaveLength(0);
  });

  it("menolak admin yang mencoba mengajukan", async () => {
    admin();
    const res = await createPengajuanUbahAction({
      pekerjaanId,
      alasanPengajuan: "Revisi nilai kontrak",
      dataUsulan: usulan(),
    });
    expect(res.ok).toBe(false);
    expect(mockSelectQueue).toHaveLength(0);
  });

  it("menolak pengajuan kedua saat masih menunggu", async () => {
    mockSelectQueue.push([job()], [], [], [], [{ id: "sudah-ada" }]);
    const res = await createPengajuanUbahAction({
      pekerjaanId,
      alasanPengajuan: "Revisi nilai kontrak",
      dataUsulan: usulan(),
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/menunggu/i);
  });

  it("menolak jika tidak ada perubahan", async () => {
    mockSelectQueue.push(
      [job()],
      [],
      [],
      [],
      [],
      [],
      [{ id: instansiId, nama: "Dinas PU" }],
      [{ id: perusahaanId, nama: "PT Jaya" }]
    );
    const res = await createPengajuanUbahAction({
      pekerjaanId,
      alasanPengajuan: "Tidak mengubah apa pun",
      dataUsulan: usulan({ nilaiKontrak: 1_000_000 }),
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/Belum ada perubahan/);
  });

  it("menolak nomer yang bentrok saat mengajukan", async () => {
    mockSelectQueue.push([job()], [], [], [], [], [{ id: "pkj-lain" }]);
    const res = await createPengajuanUbahAction({
      pekerjaanId,
      alasanPengajuan: "Ganti nomor pekerjaan",
      dataUsulan: usulan({ nomer: "PBJ-2026-999" }),
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/Nomer/);
  });

  it("menyimpan pengajuan ubah milik sendiri", async () => {
    mockSelectQueue.push(
      [job()],
      [],
      [],
      [],
      [],
      [],
      [{ id: instansiId, nama: "Dinas PU" }],
      [{ id: perusahaanId, nama: "PT Jaya" }]
    );
    mockInsertReturningQueue.push([{ id: pengajuanId }]);
    const res = await createPengajuanUbahAction({
      pekerjaanId,
      alasanPengajuan: "Revisi nilai kontrak sesuai adendum",
      dataUsulan: usulan(),
    });
    expect(res).toEqual({ ok: true, id: pengajuanId });
    expect(mockInsertCalls[0]?.table).toBe(pengajuanPerubahan);
    expect(mockInsertCalls[0]?.inTx).toBe(false);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/pengajuan");
  });

  it("menyimpan pengajuan hapus milik sendiri", async () => {
    mockSelectQueue.push([job()], [], [], [], []);
    mockInsertReturningQueue.push([{ id: pengajuanId }]);
    const res = await createPengajuanHapusAction({
      pekerjaanId,
      alasanPengajuan: "Data ganda, mohon dihapus",
    });
    expect(res.ok).toBe(true);
    const values = mockInsertCalls[0]?.values as { tipe: string; dataUsulan: unknown };
    expect(values.tipe).toBe("HAPUS");
    expect(values.dataUsulan).toBeNull();
  });

  it("hanya pemilik yang dapat membatalkan pengajuan menunggu", async () => {
    admin();
    const blockedAdmin = await cancelPengajuanAction({ id: pengajuanId });
    expect(blockedAdmin.ok).toBe(false);

    operator("op-2");
    mockSelectQueue.push([pendingRow()]);
    const blockedOther = await cancelPengajuanAction({ id: pengajuanId });
    expect(blockedOther.ok).toBe(false);

    operator("op-1");
    mockSelectQueue.push([pendingRow()]);
    const res = await cancelPengajuanAction({ id: pengajuanId });
    expect(res.ok).toBe(true);
    expect(mockUpdateCalls.at(-1)?.values).toMatchObject({ status: "DIBATALKAN" });
    expect(mockUpdateCalls.at(-1)?.inTx).toBe(false);
  });

  it("menolak pembatalan/penolakan bila status sudah berubah lebih dulu", async () => {
    operator("op-1");
    mockSelectQueue.push([pendingRow()]);
    mockUpdateReturningQueue.push([]);
    const cancelRes = await cancelPengajuanAction({ id: pengajuanId });
    expect(cancelRes.ok).toBe(false);

    admin();
    mockSelectQueue.push([pendingRow()]);
    mockUpdateReturningQueue.push([]);
    const rejectRes = await rejectPengajuanAction({
      id: pengajuanId,
      catatanAdmin: "Nilai belum sesuai adendum",
    });
    expect(rejectRes.ok).toBe(false);
  });

  it("mewajibkan catatan saat menolak dan menolak operator", async () => {
    operator();
    const forbidden = await rejectPengajuanAction({
      id: pengajuanId,
      catatanAdmin: "Tidak sesuai",
    });
    expect(forbidden.ok).toBe(false);

    admin();
    const missing = await rejectPengajuanAction({ id: pengajuanId, catatanAdmin: "no" });
    expect(missing.ok).toBe(false);

    mockSelectQueue.push([pendingRow()]);
    const res = await rejectPengajuanAction({
      id: pengajuanId,
      catatanAdmin: "Nilai belum sesuai adendum",
    });
    expect(res.ok).toBe(true);
    expect(mockUpdateCalls.at(-1)?.values).toMatchObject({
      status: "DITOLAK",
      catatanAdmin: "Nilai belum sesuai adendum",
    });
  });

  it("menerapkan ubah dalam satu transaksi", async () => {
    admin();
    const row = pendingRow();
    mockSelectQueue.push([row], [{ name: "Rina" }], [row], [job()], [], [], []);
    const res = await approvePengajuanAction({ id: pengajuanId, catatanAdmin: "Sesuai" });
    expect(res.ok).toBe(true);
    expect(txState.calls).toBe(1);
    expect(mockUpdateCalls.every((call) => call.inTx)).toBe(true);
    const riwayatInserts = mockInsertCalls.filter((call) => call.table === pekerjaanRiwayat);
    expect(riwayatInserts).toHaveLength(1);
    expect(riwayatInserts[0]?.inTx).toBe(true);
    expect(mockDeleteCalls.every((call) => call.inTx)).toBe(true);
    expect(mockUpdateCalls.map((call) => call.table)).toEqual([pekerjaan, pengajuanPerubahan]);
    expect(mockDeleteCalls.map((call) => call.table)).toEqual([
      pekerjaanGambar,
      pekerjaanDokumentasi,
      pekerjaanDokumenKelengkapan,
    ]);
    expect(mockSyncDeadlineNotifications).toHaveBeenCalledOnce();
    const riwayat = riwayatInserts[0]?.values as { catatan: string };
    expect(riwayat.catatan).toContain("Disetujui dari pengajuan Rina");
  });

  it("mempertahankan metadata foto lama saat pengajuan ubah disetujui", async () => {
    admin();
    const existingGambar = {
      id: "g-old",
      pekerjaanId,
      fileUrl: "/foto/lama.jpg",
      fileName: "lama.jpg",
      mimeType: "image/jpeg",
      fileSize: 10,
      caption: "awal",
      urutan: 1,
      uploadedBy: "op-uploader-lama",
      createdAt: new Date("2026-11-01T00:00:00.000Z"),
    };
    const row = pendingRow({
      dataUsulan: usulan({
        gambar: [
          {
            id: "g-old",
            fileUrl: "/foto/lama.jpg",
            fileName: "lama.jpg",
            mimeType: "image/jpeg",
            fileSize: 10,
            caption: "revisi",
            urutan: 1,
            uploadedBy: "op-1",
            createdAt: "2026-12-02T00:00:00.000Z",
          },
          {
            id: "g-new",
            fileUrl: "/foto/baru.jpg",
            fileName: "baru.jpg",
            mimeType: "image/jpeg",
            fileSize: 12,
            caption: "progres",
            urutan: 2,
            uploadedBy: "op-1",
            createdAt: "2026-12-02T00:00:00.000Z",
          },
        ],
      }),
    });
    mockSelectQueue.push([row], [{ name: "Rina" }], [row], [job()], [], [existingGambar], []);
    const res = await approvePengajuanAction({ id: pengajuanId });
    expect(res.ok).toBe(true);

    const insertGambar = mockInsertCalls.find(
      (call) => call.table === pekerjaanGambar
    );
    const values = insertGambar?.values as Array<{
      uploadedBy: string;
      createdAt: Date;
      caption: string;
    }>;
    expect(values).toHaveLength(2);
    expect(values[0]).toMatchObject({
      uploadedBy: "op-uploader-lama",
      createdAt: existingGambar.createdAt,
      caption: "revisi",
    });
    expect(values[1]).toMatchObject({
      uploadedBy: "op-1",
      caption: "progres",
    });
    expect(values[1]?.createdAt).toEqual(new Date("2026-12-02T00:00:00.000Z"));
  });

  it("menghapus data saat pengajuan hapus disetujui", async () => {
    admin();
    const row = pendingRow({ tipe: "HAPUS", dataUsulan: null });
    mockSelectQueue.push([row], [{ name: "Rina" }], [row], [job()]);
    const res = await approvePengajuanAction({ id: pengajuanId });
    expect(res.ok).toBe(true);
    const deleted = mockUpdateCalls.find((call) => call.table === pekerjaan);
    expect(deleted?.values).toEqual(
      expect.objectContaining({ updatedBy: "admin-1" })
    );
    expect((deleted?.values as { deletedAt?: Date }).deletedAt).toBeInstanceOf(Date);
    expect(mockDeleteCalls).toHaveLength(0);
  });

  it("tidak menerapkan apa pun jika pekerjaan sudah hilang di dalam transaksi", async () => {
    admin();
    const row = pendingRow();
    mockSelectQueue.push([row], [{ name: "Rina" }], [row], []);
    const res = await approvePengajuanAction({ id: pengajuanId });
    expect(res.ok).toBe(false);
    expect(mockUpdateCalls).toHaveLength(0);
    expect(mockSyncDeadlineNotifications).not.toHaveBeenCalled();
  });

  it("menolak persetujuan dari operator", async () => {
    operator();
    const res = await approvePengajuanAction({ id: pengajuanId });
    expect(res.ok).toBe(false);
    expect(txState.calls).toBe(0);
  });
});
