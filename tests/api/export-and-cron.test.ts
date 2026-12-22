import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import ExcelJS from "exceljs";

const {
  mockGetServerSession,
  mockUserHasPermission,
  mockQueryFiltered,
  mockSyncDeadlines,
  mockCleanupOrphans,
} = vi.hoisted(() => ({
  mockGetServerSession: vi.fn(),
  mockUserHasPermission: vi.fn(),
  mockQueryFiltered: vi.fn(),
  mockSyncDeadlines: vi.fn(),
  mockCleanupOrphans: vi.fn(),
}));

vi.mock("@/lib/auth-server", () => ({
  getServerSession: mockGetServerSession,
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      userHasPermission: mockUserHasPermission,
    },
  },
}));

vi.mock("@/lib/db-queries", () => ({
  queryFilteredPekerjaanForExport: mockQueryFiltered,
  syncDeadlineNotifications: mockSyncDeadlines,
}));

vi.mock("@/lib/storage-cleanup", () => ({
  cleanupOrphanStorageFiles: mockCleanupOrphans,
}));

import { GET as cronGET, POST as cronPOST } from "@/app/api/cron/check-deadlines/route";
import { GET as excelGET } from "@/app/api/export/excel/route";
import { GET as pdfGET } from "@/app/api/export/pdf/route";

const adminSession = {
  sessionId: "sess-1",
  user: {
    id: "usr-admin-1",
    name: "Budi Santoso",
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

const sampleExportData = {
  settings: {
    thresholdPeringatan: 7,
    thresholdKritis: 3,
    highlightBarisKritis: true,
    kopNamaInstansi: "PEMDA UJI",
    kopSubjudul: "Laporan Uji",
    kopAlamat: "Jl. Merdeka 1",
    kopKota: "Jakarta",
    kopNamaPejabat: "Budi",
    kopJabatanPejabat: "Kepala",
    kopNipPejabat: "123456",
    prefixNomorOtomatis: "PKJ-2026-",
  },
  rows: [
    {
      id: "pkj-1",
      kategori: "REHAB_RENOVASI" as const,
      nomer: "RHN-2026-001",
      namaPekerjaan: "Rehabilitasi Gedung",
      instansiId: "ins-1",
      instansiNama: "Dinas Pendidikan",
      perusahaanId: "per-1",
      perusahaanNama: "PT Karya Jaya",
      nomorSpk: "SPK/001/2026",
      gambarCount: 2,
      rabNominal: 500_000_000,
      rabFileName: "rab.pdf",
      rabFileUrl: "/api/files/rab/rab.pdf",
      dokumentasiFileName: "bast.pdf",
      dokumentasiFileUrl: "/api/files/dokumentasi/bast.pdf",
      nilaiKontrak: 480_000_000,
      masaMulai: "2026-01-01",
      masaSelesai: "2026-03-01",
      bobotProgres: 80,
      status: "BERJALAN" as const,
      deadline: {
        sisaHari: -2,
        durasiHari: 60,
        level: "OVERDUE" as const,
        label: "Terlambat 2 hari",
        shortLabel: "Lewat 2 hr",
      },
    },
    {
      id: "pkj-2",
      kategori: "PENGADAAN_BARANG_JASA" as const,
      nomer: "PBJ-2026-001",
      namaPekerjaan: "Pengadaan Server",
      instansiId: "ins-1",
      instansiNama: "Dinas Pendidikan",
      perusahaanId: "per-1",
      perusahaanNama: "PT Tekno",
      nomorSpk: "SPK/002/2026",
      gambarCount: 0,
      rabNominal: 200_000_000,
      rabFileName: null,
      rabFileUrl: null,
      dokumentasiFileName: null,
      dokumentasiFileUrl: null,
      nilaiKontrak: 190_000_000,
      masaMulai: "2026-01-01",
      masaSelesai: "2026-06-01",
      bobotProgres: 40,
      status: "BERJALAN" as const,
      deadline: {
        sisaHari: 40,
        durasiHari: 150,
        level: "AMAN" as const,
        label: "Sisa 40 hari",
        shortLabel: "40 hr lagi",
      },
    },
  ],
};

describe("API Export (Excel & PDF) and Cron", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = "test-cron-secret";
    mockGetServerSession.mockResolvedValue(adminSession);
    mockUserHasPermission.mockResolvedValue({ success: true });
    mockQueryFiltered.mockResolvedValue(sampleExportData);
    mockSyncDeadlines.mockResolvedValue(3);
    mockCleanupOrphans.mockResolvedValue({ scanned: 5, deleted: 2, skippedRecent: 1 });
  });

  describe("POST /api/cron/check-deadlines", () => {
    it("rejects unauthorized cron requests and runs sync with valid Bearer token", async () => {
      const noAuth = await cronPOST(
        new NextRequest("http://localhost:3000/api/cron/check-deadlines", {
          method: "POST",
        })
      );
      expect(noAuth.status).toBe(401);

      const wrongAuth = await cronPOST(
        new NextRequest("http://localhost:3000/api/cron/check-deadlines", {
          method: "POST",
          headers: { authorization: "Bearer wrong" },
        })
      );
      expect(wrongAuth.status).toBe(401);

      const valid = await cronPOST(
        new NextRequest("http://localhost:3000/api/cron/check-deadlines", {
          method: "POST",
          headers: { authorization: "Bearer test-cron-secret" },
        })
      );
      expect(valid.status).toBe(200);
      const body = (await valid.json()) as {
        ok: boolean;
        createdNotifications: number;
        cleanedStorageFiles: number;
      };
      expect(body.ok).toBe(true);
      expect(body.createdNotifications).toBe(3);
      expect(body.cleanedStorageFiles).toBe(2);

      const vercelCronGet = await cronGET(
        new NextRequest("http://localhost:3000/api/cron/check-deadlines", {
          method: "GET",
          headers: { authorization: "Bearer test-cron-secret" },
        })
      );
      expect(vercelCronGet.status).toBe(200);
    });
  });

  describe("GET /api/export/excel", () => {
    it("blocks unauthenticated (401) and operator (403) requests", async () => {
      mockGetServerSession.mockResolvedValue(null);
      const unauth = await excelGET(
        new NextRequest("http://localhost:3000/api/export/excel")
      );
      expect(unauth.status).toBe(401);

      mockGetServerSession.mockResolvedValue(operatorSession);
      mockUserHasPermission.mockResolvedValue({ success: false });
      const forbidden = await excelGET(
        new NextRequest("http://localhost:3000/api/export/excel")
      );
      expect(forbidden.status).toBe(403);
    });

    it("generates a multi-sheet .xlsx workbook separated by kategori", async () => {
      const res = await excelGET(
        new NextRequest("http://localhost:3000/api/export/excel?status=BERJALAN")
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toContain("spreadsheetml.sheet");

      const buf = Buffer.from(await res.arrayBuffer());
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buf as unknown as ArrayBuffer);

      expect(wb.worksheets.map((w) => w.name)).toEqual([
        "Rekap Gabungan",
        "Pengadaan Barang & Jasa",
        "Rehab & Renovasi",
        "Ringkasan per Instansi",
      ]);

      const sheet1 = wb.getWorksheet("Rekap Gabungan")!;
      expect(sheet1.getRow(5).getCell(2).value).toBe("Rehab & Renovasi");
      expect(sheet1.getRow(5).getCell(3).value).toBe("RHN-2026-001");
      expect(sheet1.getRow(5).getCell(7).value).toBe(500_000_000);
      expect(sheet1.getRow(5).getCell(8).value).toBe("Sudah");
      expect(sheet1.getRow(5).getCell(10).value).toBe("SPK/001/2026");
      expect(sheet1.getRow(5).getCell(18).value).toBe("Lengkap");
      expect(sheet1.getRow(7).getCell(7).value).toBe(700_000_000);
      expect(sheet1.getRow(7).getCell(11).value).toBe(670_000_000);

      const sheetPbj = wb.getWorksheet("Pengadaan Barang & Jasa")!;
      expect(sheetPbj.getRow(5).getCell(3).value).toBe("PBJ-2026-001");

      const sheetRehab = wb.getWorksheet("Rehab & Renovasi")!;
      expect(sheetRehab.getRow(5).getCell(3).value).toBe("RHN-2026-001");
    });
  });

  describe("GET /api/export/pdf", () => {
    it("blocks unauthenticated (401) and operator (403) requests", async () => {
      mockGetServerSession.mockResolvedValue(null);
      const unauth = await pdfGET(
        new NextRequest("http://localhost:3000/api/export/pdf")
      );
      expect(unauth.status).toBe(401);

      mockGetServerSession.mockResolvedValue(operatorSession);
      mockUserHasPermission.mockResolvedValue({ success: false });
      const forbidden = await pdfGET(
        new NextRequest("http://localhost:3000/api/export/pdf")
      );
      expect(forbidden.status).toBe(403);
    });

    it("generates a valid PDF binary stream for admin", async () => {
      const res = await pdfGET(
        new NextRequest("http://localhost:3000/api/export/pdf")
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toBe("application/pdf");

      const buf = Buffer.from(await res.arrayBuffer());
      expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
      expect(buf.length).toBeGreaterThan(1000);
    });
  });
});
