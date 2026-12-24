import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSelectQueue } = vi.hoisted(() => ({
  mockSelectQueue: [] as unknown[][],
}));

function makeSelectChain(result: unknown[]) {
  const chain: Record<string, unknown> = {
    from: () => chain,
    innerJoin: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: () => chain,
    then: (resolve: (value: unknown[]) => unknown) =>
      Promise.resolve(result).then(resolve),
  };
  return chain;
}

vi.mock("@/db", () => ({
  db: {
    select: () => makeSelectChain(mockSelectQueue.shift() ?? []),
  },
}));

import {
  fetchPublicMonitoringData,
  mapPublicImageUrl,
} from "@/lib/public-queries";

describe("public-queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSelectQueue.length = 0;
  });

  it("maps only public image URLs and rejects sensitive/unknown paths", () => {
    expect(mapPublicImageUrl("data:image/png;base64,AAAA")).toBe(
      "data:image/png;base64,AAAA"
    );
    expect(mapPublicImageUrl("/api/files/images/a.png")).toBe(
      "/api/public/files/images/a.png"
    );
    expect(mapPublicImageUrl("/api/public/files/images/a.png")).toBe(
      "/api/public/files/images/a.png"
    );
    expect(mapPublicImageUrl("/api/files/rab/rahasia.pdf")).toBeNull();
    expect(mapPublicImageUrl("/api/files/dokumentasi/foto.jpg")).toBeNull();
    expect(mapPublicImageUrl("https://example.com/lain.png")).toBeNull();
    expect(mapPublicImageUrl("/api/files/images/../rahasia.png")).toBeNull();
    expect(mapPublicImageUrl(null)).toBeNull();
  });

  it("returns minimized public monitoring data with mapped fields only", async () => {
    mockSelectQueue.push([
      {
        value: {
          thresholdPeringatan: 10,
          thresholdKritis: 4,
          highlightBarisKritis: false,
          kopNamaInstansi: "Rahasia Kop",
          kopNipPejabat: "123",
        },
      },
    ]);
    mockSelectQueue.push([{ id: "ins-1", nama: "Dinas PU" }]);
    mockSelectQueue.push([{ id: "per-1", nama: "PT Karya" }]);
    mockSelectQueue.push([
      {
        id: "pkj-1",
        kategori: "PENGADAAN_BARANG_JASA",
        nomer: "PKJ-2026-001",
        namaPekerjaan: "Jalan Poros",
        instansiId: "ins-1",
        perusahaanId: "per-1",
        nomorSpk: "SPK/01/2026",
        jaminanPelaksanaanFileUrl: "/api/files/dokumentasi/jp.pdf",
        jaminanPemeliharaanFileUrl: null,
        noSpm: "SPM-01",
        noSp2d: "SP2D-01",
        bpjsKetenagakerjaanFileUrl: null,
        rabNominal: "1000000.00",
        rabFileUrl: "/api/files/rab/rahasia.pdf",
        dokumentasiFileUrl: null,
        nilaiKontrak: "950000.00",
        masaMulai: "2026-01-01",
        masaSelesai: "2026-02-01",
        bobotProgres: "50.00",
        status: "BERJALAN",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-02T00:00:00.000Z"),
      },
    ]);
    mockSelectQueue.push([
      {
        pekerjaanId: "pkj-1",
        fileUrl: "/api/files/images/foto-1.png",
        urutan: 1,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      {
        pekerjaanId: "pkj-1",
        fileUrl: "/api/files/images/foto-2.png",
        urutan: 2,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]);
    mockSelectQueue.push([]); // dokumentasi rows
    mockSelectQueue.push([]); // dokumen kelengkapan rows

    const data = await fetchPublicMonitoringData();

    expect(data.pengaturan).toEqual({
      thresholdPeringatan: 10,
      thresholdKritis: 4,
      highlightBarisKritis: false,
    });
    expect(data.lastUpdatedAt).toBe("2026-01-02T00:00:00.000Z");
    expect(data.instansi).toEqual([{ id: "ins-1", nama: "Dinas PU" }]);
    expect(data.perusahaan).toEqual([{ id: "per-1", nama: "PT Karya" }]);
    expect(data.pekerjaan).toHaveLength(1);

    const row = data.pekerjaan[0];
    expect(row).toEqual({
      id: "pkj-1",
      kategori: "PENGADAAN_BARANG_JASA",
      nomer: "PKJ-2026-001",
      namaPekerjaan: "Jalan Poros",
      instansiId: "ins-1",
      perusahaanId: "per-1",
      nomorSpk: "SPK/01/2026",
      hasJaminanPelaksanaan: true,
      hasJaminanPemeliharaan: false,
      noSpm: "SPM-01",
      noSp2d: "SP2D-01",
      hasBpjsKetenagakerjaan: false,
      hasLaporan: false,
      hasShopDrawing: false,
      hasAsBuiltDrawing: false,
      hasCco: false,
      rabNominal: 1000000,
      nilaiKontrak: 950000,
      masaMulai: "2026-01-01",
      masaSelesai: "2026-02-01",
      bobotProgres: 50,
      status: "BERJALAN",
      hasRab: true,
      hasDokumentasi: false,
      thumbnailUrl: "/api/public/files/images/foto-1.png",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
    });
    expect(row).not.toHaveProperty("rabFileUrl");
    expect(row).not.toHaveProperty("dokumentasiFileUrl");
    expect(row).not.toHaveProperty("createdBy");
    expect(row).not.toHaveProperty("email");
    expect(row).not.toHaveProperty("pengajuan");
    expect(row).not.toHaveProperty("riwayat");
    expect(row).not.toHaveProperty("notifikasi");
    expect(JSON.stringify(data)).not.toContain("Rahasia Kop");
    expect(JSON.stringify(data)).not.toContain("rahasia.pdf");
  });

  it("handles empty data and falls back to default public thresholds", async () => {
    mockSelectQueue.push([]);
    mockSelectQueue.push([]);
    mockSelectQueue.push([]);
    mockSelectQueue.push([]);
    mockSelectQueue.push([]);
    mockSelectQueue.push([]);
    mockSelectQueue.push([]);

    const data = await fetchPublicMonitoringData();

    expect(data.pekerjaan).toEqual([]);
    expect(data.lastUpdatedAt).toBeNull();
    expect(data.pengaturan).toEqual({
      thresholdPeringatan: 7,
      thresholdKritis: 3,
      highlightBarisKritis: true,
    });
  });
});
