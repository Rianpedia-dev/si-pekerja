import { describe, expect, it } from "vitest";
import {
  buildBobotChartData,
  buildNilaiKontrakChartData,
  buildNilaiKontrakSummary,
} from "@/lib/dashboard-chart-utils";

const instansiList = [
  { id: "ins-1", nama: "Dinas Pekerjaan Umum", kode: "DPU" },
  { id: "ins-2", nama: "Dinas Pendidikan", kode: "DISDIK" },
];

const perusahaanList = [
  { id: "per-1", nama: "PT Maju Bersama" },
  { id: "per-2", nama: "CV Karya Mandiri Sejahtera Nusantara" },
];

describe("buildBobotChartData", () => {
  const sampleJobs = [
    {
      status: "BERJALAN" as const,
      bobotProgres: 40,
      masaMulai: "2026-01-01",
      createdAt: "2026-01-01T00:00:00.000Z",
      namaPekerjaan: "Pekerjaan A",
      nomer: "PBJ-01",
      instansiId: "ins-1",
      perusahaanId: "per-1",
      nilaiKontrak: 100_000_000,
    },
    {
      status: "SELESAI" as const,
      bobotProgres: 100,
      masaMulai: "2026-01-01",
      createdAt: "2026-01-01T00:00:00.000Z",
      namaPekerjaan: "Pekerjaan B",
      nomer: "PBJ-02",
      instansiId: "ins-1",
      perusahaanId: "per-1",
      nilaiKontrak: 250_000_000,
    },
    {
      status: "DIBATALKAN" as const,
      bobotProgres: 0,
      masaMulai: "2026-01-01",
      createdAt: "2026-01-01T00:00:00.000Z",
      namaPekerjaan: "Pekerjaan Batal",
      nomer: "PBJ-03",
      instansiId: "ins-1",
      perusahaanId: "per-1",
      nilaiKontrak: 500_000_000,
    },
    {
      status: "TERKENDALA" as const,
      bobotProgres: 90,
      masaMulai: "2026-01-01",
      createdAt: "2026-01-01T00:00:00.000Z",
      namaPekerjaan: "Pekerjaan C",
      nomer: "PBJ-04",
      instansiId: "ins-2",
      perusahaanId: "per-2",
      nilaiKontrak: 400_000_000,
    },
    {
      status: "BERJALAN" as const,
      bobotProgres: 20,
      masaMulai: "2026-01-01",
      createdAt: "2026-01-01T00:00:00.000Z",
      namaPekerjaan: "Tanpa Perusahaan",
      nomer: "PBJ-05",
      instansiId: "ins-2",
      perusahaanId: "per-tidak-ada",
      nilaiKontrak: 50_000_000,
    },
  ];

  it("aggregates average bobot and total nilai kontrak per perusahaan excluding DIBATALKAN", () => {
    const result = buildBobotChartData({
      pekerjaan: sampleJobs,
      instansiList,
      perusahaanList,
      mode: "perusahaan",
      isMobile: false,
    });

    expect(result).toHaveLength(3);
    expect(result[0]).toMatchObject({
      fullName: "CV Karya Mandiri Sejahtera Nusantara (1 paket)",
      bobot: 90,
      totalNilai: 400_000_000,
      count: 1,
    });
    expect(result[0].label).toContain("…");
    expect(result[1]).toMatchObject({
      label: "PT Maju Bersama",
      fullName: "PT Maju Bersama (2 paket)",
      bobot: 70,
      totalNilai: 350_000_000,
      count: 2,
    });
    expect(result[2]).toMatchObject({
      label: "Lainnya",
      fullName: "Lainnya (1 paket)",
      bobot: 20,
      totalNilai: 50_000_000,
      count: 1,
    });
  });

  it("keeps instansi and pekerjaan totals consistent and sorted", () => {
    const instansi = buildBobotChartData({
      pekerjaan: sampleJobs,
      instansiList,
      perusahaanList,
      mode: "instansi",
      isMobile: false,
    });
    expect(instansi[0]).toMatchObject({
      label: "DPU",
      bobot: 70,
      totalNilai: 350_000_000,
    });
    expect(instansi[1]).toMatchObject({
      label: "DISDIK",
      bobot: 55,
      totalNilai: 450_000_000,
    });
  });
});

describe("buildNilaiKontrakChartData & buildNilaiKontrakSummary", () => {
  const sampleJobs = [
    {
      id: "id-1",
      kategori: "PENGADAAN_BARANG_JASA" as const,
      status: "BERJALAN" as const,
      bobotProgres: 40,
      masaMulai: "2026-01-01",
      createdAt: "2026-01-01T00:00:00.000Z",
      namaPekerjaan: "Pengadaan Server",
      nomer: "PBJ-01",
      instansiId: "ins-1",
      perusahaanId: "per-1",
      rabNominal: 120_000_000,
      nilaiKontrak: 100_000_000,
    },
    {
      id: "id-2",
      kategori: "REHAB_RENOVASI" as const,
      status: "SELESAI" as const,
      bobotProgres: 100,
      masaMulai: "2026-01-01",
      createdAt: "2026-01-01T00:00:00.000Z",
      namaPekerjaan: "Renovasi Aula",
      nomer: "RHN-01",
      instansiId: "ins-1",
      perusahaanId: "per-1",
      rabNominal: 280_000_000,
      nilaiKontrak: 250_000_000,
    },
    {
      id: "id-3",
      kategori: "REHAB_RENOVASI" as const,
      status: "TERKENDALA" as const,
      bobotProgres: 60,
      masaMulai: "2026-01-01",
      createdAt: "2026-01-01T00:00:00.000Z",
      namaPekerjaan: "Perbaikan Gedung B",
      nomer: "RHN-02",
      instansiId: "ins-2",
      perusahaanId: "per-2",
      rabNominal: 400_000_000,
      nilaiKontrak: 450_000_000,
    },
    {
      id: "id-4",
      kategori: "PENGADAAN_BARANG_JASA" as const,
      status: "DIBATALKAN" as const,
      bobotProgres: 0,
      masaMulai: "2026-01-01",
      createdAt: "2026-01-01T00:00:00.000Z",
      namaPekerjaan: "Paket Dibatalkan",
      nomer: "PBJ-99",
      instansiId: "ins-2",
      perusahaanId: "per-2",
      rabNominal: 900_000_000,
      nilaiKontrak: 900_000_000,
    },
    {
      id: "id-5",
      kategori: "PENGADAAN_BARANG_JASA" as const,
      status: "DRAFT" as const,
      bobotProgres: 0,
      masaMulai: "2026-01-01",
      createdAt: "2026-01-01T00:00:00.000Z",
      namaPekerjaan: "Paket Draft",
      nomer: "PBJ-DRF",
      instansiId: "ins-1",
      perusahaanId: "per-1",
      rabNominal: 500_000_000,
      nilaiKontrak: 500_000_000,
    },
  ];

  it("aggregates nilai kontrak by perusahaan sorted descending, including DIBATALKAN and excluding DRAFT", () => {
    const result = buildNilaiKontrakChartData({
      pekerjaan: sampleJobs,
      instansiList,
      perusahaanList,
      mode: "perusahaan",
      isMobile: false,
    });

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      fullName: "CV Karya Mandiri Sejahtera Nusantara (2 paket)",
      nilaiKontrak: 1_350_000_000,
      totalRab: 1_300_000_000,
      selisihRab: -50_000_000,
      porsiPersen: 79.4,
      count: 2,
    });
    expect(result[1]).toMatchObject({
      label: "PT Maju Bersama",
      fullName: "PT Maju Bersama (2 paket)",
      nilaiKontrak: 350_000_000,
      totalRab: 400_000_000,
      selisihRab: 50_000_000,
      porsiPersen: 20.6,
      count: 2,
    });
  });

  it("aggregates nilai kontrak by instansi and pekerjaan", () => {
    const byInstansi = buildNilaiKontrakChartData({
      pekerjaan: sampleJobs,
      instansiList,
      perusahaanList,
      mode: "instansi",
      isMobile: false,
    });
    expect(byInstansi[0]).toMatchObject({
      label: "DISDIK",
      nilaiKontrak: 1_350_000_000,
    });
    expect(byInstansi[1]).toMatchObject({
      label: "DPU",
      nilaiKontrak: 350_000_000,
    });

    const byPekerjaan = buildNilaiKontrakChartData({
      pekerjaan: sampleJobs,
      instansiList,
      perusahaanList,
      mode: "pekerjaan",
      isMobile: false,
    });
    expect(byPekerjaan).toHaveLength(4);
    expect(byPekerjaan.map((d) => d.nilaiKontrak)).toEqual([
      900_000_000,
      450_000_000,
      250_000_000,
      100_000_000,
    ]);
  });

  it("computes summary breakdown by kategori, status (excluding DRAFT only), and top 5 pekerjaan", () => {
    const summary = buildNilaiKontrakSummary(sampleJobs);
    expect(summary.activeCount).toBe(4);
    expect(summary.dibatalkanCount).toBe(1);
    expect(summary.totalNilai).toBe(1_700_000_000);
    expect(summary.totalRab).toBe(1_700_000_000);
    expect(summary.selisihRab).toBe(0);
    expect(summary.efisiensiPersen).toBe(0);

    expect(summary.byKategori[0]).toMatchObject({
      kategori: "PENGADAAN_BARANG_JASA",
      count: 2,
      totalNilai: 1_000_000_000,
      porsiPersen: 58.8,
    });
    expect(summary.byKategori[1]).toMatchObject({
      kategori: "REHAB_RENOVASI",
      count: 2,
      totalNilai: 700_000_000,
      porsiPersen: 41.2,
    });

    expect(summary.byStatus.map((s) => s.status)).toEqual([
      "BERJALAN",
      "SELESAI",
      "TERKENDALA",
      "DIBATALKAN",
    ]);
    expect(summary.topPekerjaan.map((t) => t.nomer)).toEqual([
      "PBJ-99",
      "RHN-02",
      "RHN-01",
      "PBJ-01",
    ]);
  });

  it("handles empty or zero-value lists safely without NaN", () => {
    const emptySummary = buildNilaiKontrakSummary([]);
    expect(emptySummary.totalNilai).toBe(0);
    expect(emptySummary.avgNilai).toBe(0);
    expect(emptySummary.efisiensiPersen).toBeNull();
    expect(emptySummary.topPekerjaan).toEqual([]);

    const zeroJobs = [
      {
        status: "BERJALAN" as const,
        bobotProgres: 10,
        masaMulai: "2026-01-01",
        createdAt: "2026-01-01T00:00:00.000Z",
        namaPekerjaan: "Tanpa Nilai",
        nomer: "PBJ-00",
        instansiId: "ins-1",
        nilaiKontrak: 0,
        rabNominal: 0,
      },
    ];
    const zeroChart = buildNilaiKontrakChartData({
      pekerjaan: zeroJobs,
      instansiList,
      perusahaanList,
      mode: "pekerjaan",
      isMobile: true,
    });
    expect(zeroChart[0].porsiPersen).toBe(0);
  });
});
