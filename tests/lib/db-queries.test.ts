import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockSelectQueue,
  mockInsertValues,
  mockInsertReturningQueue,
} = vi.hoisted(() => ({
  mockSelectQueue: [] as unknown[][],
  mockInsertValues: [] as unknown[],
  mockInsertReturningQueue: [] as unknown[][],
}));

function makeSelectChain(result: unknown[]) {
  const chain: Record<string, unknown> = {
    from: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: () => Promise.resolve(result),
    then: (resolve: (v: unknown[]) => unknown) => Promise.resolve(result).then(resolve),
  };
  return chain;
}

vi.mock("@/db", () => ({
  db: {
    select: () => makeSelectChain(mockSelectQueue.shift() ?? []),
    insert: () => ({
      values: (vals: unknown) => {
        mockInsertValues.push(vals);
        const ret = mockInsertReturningQueue.shift() ?? [];
        const obj = {
          onConflictDoNothing: () => obj,
          returning: async () => ret,
        };
        return obj;
      },
    }),
  },
}));

import {
  DEFAULT_PENGATURAN,
  fetchAuthorizedDatabaseSnapshot,
  queryFilteredPekerjaanForExport,
  syncDeadlineNotifications,
} from "@/lib/db-queries";

describe("db-queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSelectQueue.length = 0;
    mockInsertValues.length = 0;
    mockInsertReturningQueue.length = 0;
  });

  it("syncs deadline notifications only for unfinished jobs within threshold or overdue", async () => {
    const today = new Date().toISOString().slice(0, 10);
    mockSelectQueue.push([{ key: "sistem", value: DEFAULT_PENGATURAN }]);
    mockSelectQueue.push([
      {
        id: "pkj-due-today",
        nomer: "PKJ-01",
        namaPekerjaan: "Jatuh Tempo Hari Ini",
        masaMulai: "2026-01-01",
        masaSelesai: today,
        status: "BERJALAN",
        bobotProgres: "80.00",
      },
      {
        id: "pkj-done",
        nomer: "PKJ-02",
        namaPekerjaan: "Sudah Selesai",
        masaMulai: "2026-01-01",
        masaSelesai: today,
        status: "SELESAI",
        bobotProgres: "100.00",
      },
    ]);
    mockInsertReturningQueue.push([{ id: "notif-1" }]);

    const added = await syncDeadlineNotifications();
    expect(added).toBe(1);
    expect(mockInsertValues).toHaveLength(1);
  });

  it("hides other users' emails from operator snapshot", async () => {
    mockSelectQueue.push([{ key: "sistem", value: DEFAULT_PENGATURAN }]); // settings
    mockSelectQueue.push([{ id: "ins-1", nama: "Dinas PU", kode: "PU", createdAt: new Date("2026-01-01") }]); // instansi
    mockSelectQueue.push([{ id: "per-1", nama: "PT Jaya", kontak: "021", alamat: "Jkt", createdAt: new Date("2026-01-01") }]); // perusahaan
    mockSelectQueue.push([]); // pekerjaan
    mockSelectQueue.push([]); // gambar
    mockSelectQueue.push([]); // dokumentasi
    mockSelectQueue.push([]); // dokumen kelengkapan
    mockSelectQueue.push([]); // riwayat
    mockSelectQueue.push([]); // notif
    mockSelectQueue.push([]); // notif pengajuan
    mockSelectQueue.push([
      {
        id: "usr-admin",
        name: "Admin",
        username: "admin",
        email: "admin@sipekerja.go.id",
        role: "admin",
        banned: false,
        createdAt: new Date("2026-01-01"),
      },
      {
        id: "usr-op-1",
        name: "Rina",
        username: "operator",
        email: "operator@sipekerja.go.id",
        role: "operator",
        banned: false,
        createdAt: new Date("2026-01-01"),
      },
    ]);
    mockSelectQueue.push([]); // pengajuan

    const snapshot = await fetchAuthorizedDatabaseSnapshot({
      id: "usr-op-1",
      name: "Rina",
      username: "operator",
      email: "operator@sipekerja.go.id",
      role: "operator",
      banned: false,
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    const adminEntry = snapshot.users.find((u) => u.id === "usr-admin");
    const selfEntry = snapshot.users.find((u) => u.id === "usr-op-1");
    expect(adminEntry?.username).toBe("");
    expect(adminEntry?.email).toBe("");
    expect(selfEntry?.username).toBe("operator");
    expect(selfEntry?.email).toBe("operator@sipekerja.go.id");
  });

  it("filters export rows by search query, instansi, status, and urgensi", async () => {
    mockSelectQueue.push([{ key: "sistem", value: DEFAULT_PENGATURAN }]);
    mockSelectQueue.push([
      {
        id: "pkj-1",
        kategori: "PENGADAAN_BARANG_JASA",
        nomer: "PKJ-2026-001",
        namaPekerjaan: "Jalan Poros",
        instansiId: "ins-1",
        perusahaanId: "per-1",
        rabNominal: "1000000.00",
        nilaiKontrak: "950000.00",
        masaMulai: "2026-01-01",
        masaSelesai: "2026-02-01",
        bobotProgres: "50.00",
        status: "BERJALAN",
      },
      {
        id: "pkj-2",
        kategori: "REHAB_RENOVASI",
        nomer: "PKJ-2026-002",
        namaPekerjaan: "Gedung Sekolah",
        instansiId: "ins-2",
        perusahaanId: "per-1",
        rabNominal: "2000000.00",
        nilaiKontrak: "1900000.00",
        masaMulai: "2026-01-01",
        masaSelesai: "2026-12-30",
        bobotProgres: "100.00",
        status: "SELESAI",
      },
    ]);
    mockSelectQueue.push([
      { id: "ins-1", nama: "Dinas PU" },
      { id: "ins-2", nama: "Dinas Pendidikan" },
    ]);
    mockSelectQueue.push([{ id: "per-1", nama: "PT Karya" }]);
    mockSelectQueue.push([{ pekerjaanId: "pkj-1" }, { pekerjaanId: "pkj-1" }]);
    mockSelectQueue.push([{ pekerjaanId: "pkj-1" }, { pekerjaanId: "pkj-1" }, { pekerjaanId: "pkj-1" }]);
    mockSelectQueue.push([]); // dokumen kelengkapan

    const res = await queryFilteredPekerjaanForExport({
      userId: "usr-admin-1",
      isAdmin: true,
      kategori: "PENGADAAN_BARANG_JASA",
      search: "poros",
      status: "BERJALAN",
    });

    expect(res.rows).toHaveLength(1);
    expect(res.rows[0].nomer).toBe("PKJ-2026-001");
    expect(res.rows[0].kategori).toBe("PENGADAAN_BARANG_JASA");
    expect(res.rows[0].gambarCount).toBe(2);
    expect(res.rows[0].dokumentasiCount).toBe(3);
  });

  it("excludes DRAFT rows when excludeDraft is true", async () => {
    mockSelectQueue.push([{ key: "sistem", value: DEFAULT_PENGATURAN }]);
    mockSelectQueue.push([
      {
        id: "pkj-draft",
        kategori: "PENGADAAN_BARANG_JASA",
        nomer: "PKJ-2026-003",
        namaPekerjaan: "Rencana Draft",
        instansiId: "ins-1",
        perusahaanId: "per-1",
        rabNominal: "100000.00",
        nilaiKontrak: "90000.00",
        masaMulai: "2026-01-01",
        masaSelesai: "2026-05-01",
        bobotProgres: "0.00",
        status: "DRAFT",
      },
      {
        id: "pkj-active",
        kategori: "PENGADAAN_BARANG_JASA",
        nomer: "PKJ-2026-004",
        namaPekerjaan: "Pekerjaan Aktif",
        instansiId: "ins-1",
        perusahaanId: "per-1",
        rabNominal: "200000.00",
        nilaiKontrak: "180000.00",
        masaMulai: "2026-01-01",
        masaSelesai: "2026-05-01",
        bobotProgres: "50.00",
        status: "BERJALAN",
      },
    ]);
    mockSelectQueue.push([{ id: "ins-1", nama: "Dinas PU" }]);
    mockSelectQueue.push([{ id: "per-1", nama: "PT Karya" }]);
    mockSelectQueue.push([]);
    mockSelectQueue.push([]);
    mockSelectQueue.push([]);

    const excluded = await queryFilteredPekerjaanForExport({
      userId: "usr-admin-1",
      isAdmin: true,
      excludeDraft: true,
    });
    expect(excluded.rows.map((r) => r.id)).toEqual(["pkj-active"]);
  });
});
