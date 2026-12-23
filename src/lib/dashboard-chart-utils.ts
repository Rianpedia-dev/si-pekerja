import type { PekerjaanKategori, PekerjaanStatus } from "@/types/domain";

export type DashboardChartPekerjaan = {
  id?: string;
  kategori?: PekerjaanKategori;
  status: PekerjaanStatus;
  bobotProgres: number;
  masaMulai: string;
  createdAt: string;
  namaPekerjaan: string;
  nomer: string;
  instansiId: string;
  perusahaanId?: string;
  rabNominal?: number;
  nilaiKontrak?: number;
};

export type DashboardChartInstansi = {
  id: string;
  nama: string;
  kode?: string;
};

export type DashboardChartPerusahaan = {
  id: string;
  nama: string;
};

export type BobotChartMode = "pekerjaan" | "instansi" | "perusahaan";

export type BobotChartDatum = {
  label: string;
  fullName: string;
  bobot: number;
  totalNilai: number;
  count: number;
  fill: string;
};

function truncateLabel(text: string, maxLen: number): string {
  return text.length > maxLen ? `${text.slice(0, maxLen)}…` : text;
}

export function buildBobotChartData(params: {
  pekerjaan: DashboardChartPekerjaan[];
  instansiList: DashboardChartInstansi[];
  perusahaanList?: DashboardChartPerusahaan[];
  mode: BobotChartMode;
  isMobile: boolean;
}): BobotChartDatum[] {
  const { pekerjaan, instansiList, perusahaanList = [], mode, isMobile } =
    params;
  const active = pekerjaan.filter((p) => p.status !== "DIBATALKAN");
  const maxLen = isMobile ? 16 : 26;

  if (mode === "pekerjaan") {
    return [...active]
      .sort((a, b) => b.bobotProgres - a.bobotProgres)
      .slice(0, 7)
      .map((p) => ({
        label: truncateLabel(p.namaPekerjaan, maxLen),
        fullName: `${p.nomer} — ${p.namaPekerjaan}`,
        bobot: Number(p.bobotProgres.toFixed(1)),
        totalNilai: Number(p.nilaiKontrak ?? 0),
        count: 1,
        fill:
          p.bobotProgres >= 100
            ? "var(--chart-5)"
            : p.status === "TERKENDALA"
              ? "var(--destructive)"
              : p.bobotProgres >= 70
                ? "var(--chart-2)"
                : "var(--chart-1)",
      }));
  }

  if (mode === "instansi") {
    const instansiById = new Map(instansiList.map((i) => [i.id, i]));
    const map = new Map<
      string,
      { nama: string; sum: number; count: number; totalNilai: number }
    >();
    active.forEach((p) => {
      const ins = instansiById.get(p.instansiId);
      const nama = ins?.kode || ins?.nama || "Lainnya";
      const cur = map.get(p.instansiId) ?? {
        nama,
        sum: 0,
        count: 0,
        totalNilai: 0,
      };
      cur.sum += p.bobotProgres;
      cur.count += 1;
      cur.totalNilai += Number(p.nilaiKontrak ?? 0);
      map.set(p.instansiId, cur);
    });

    return Array.from(map.values())
      .map((item) => {
        const avg = item.count > 0 ? item.sum / item.count : 0;
        return {
          label: truncateLabel(item.nama, maxLen),
          fullName: `${item.nama} (${item.count} paket)`,
          bobot: Number(avg.toFixed(1)),
          totalNilai: item.totalNilai,
          count: item.count,
          fill:
            avg >= 80
              ? "var(--chart-4)"
              : avg >= 50
                ? "var(--chart-2)"
                : "var(--chart-1)",
        };
      })
      .sort((a, b) => b.bobot - a.bobot || b.totalNilai - a.totalNilai);
  }

  const perusahaanById = new Map(perusahaanList.map((p) => [p.id, p]));
  const map = new Map<
    string,
    { nama: string; sum: number; count: number; totalNilai: number }
  >();
  active.forEach((p) => {
    const key = p.perusahaanId || "__lainnya__";
    const per = p.perusahaanId ? perusahaanById.get(p.perusahaanId) : undefined;
    const nama = per?.nama || "Lainnya";
    const cur = map.get(key) ?? {
      nama,
      sum: 0,
      count: 0,
      totalNilai: 0,
    };
    cur.sum += p.bobotProgres;
    cur.count += 1;
    cur.totalNilai += Number(p.nilaiKontrak ?? 0);
    map.set(key, cur);
  });

  return Array.from(map.values())
    .map((item) => {
      const avg = item.count > 0 ? item.sum / item.count : 0;
      return {
        label: truncateLabel(item.nama, isMobile ? 16 : 24),
        fullName: `${item.nama} (${item.count} paket)`,
        bobot: Number(avg.toFixed(1)),
        totalNilai: item.totalNilai,
        count: item.count,
        fill:
          avg >= 80
            ? "var(--chart-4)"
            : avg >= 50
              ? "var(--chart-2)"
              : "var(--chart-1)",
      };
    })
    .sort((a, b) => b.bobot - a.bobot || b.totalNilai - a.totalNilai);
}

export type NilaiKontrakChartMode = "perusahaan" | "instansi" | "pekerjaan";

export type NilaiKontrakChartDatum = {
  label: string;
  fullName: string;
  nilaiKontrak: number;
  totalRab: number;
  selisihRab: number;
  porsiPersen: number;
  count: number;
  fill: string;
};

export type NilaiKontrakKategoriBreakdown = {
  kategori: PekerjaanKategori;
  count: number;
  totalNilai: number;
  totalRab: number;
  porsiPersen: number;
};

export type NilaiKontrakStatusBreakdown = {
  status: Extract<
    PekerjaanStatus,
    "BERJALAN" | "SELESAI" | "TERKENDALA" | "DIBATALKAN"
  >;
  count: number;
  totalNilai: number;
  porsiPersen: number;
};

export type NilaiKontrakTopItem = {
  id?: string;
  nomer: string;
  namaPekerjaan: string;
  status: PekerjaanStatus;
  nilaiKontrak: number;
  porsiPersen: number;
};

export type NilaiKontrakSummary = {
  activeCount: number;
  dibatalkanCount: number;
  totalNilai: number;
  totalRab: number;
  avgNilai: number;
  selisihRab: number;
  efisiensiPersen: number | null;
  byKategori: NilaiKontrakKategoriBreakdown[];
  byStatus: NilaiKontrakStatusBreakdown[];
  topPekerjaan: NilaiKontrakTopItem[];
};

function toPositiveNumber(value?: number): number {
  return Number.isFinite(value) && Number(value) > 0 ? Number(value) : 0;
}

function calcSharePercent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Number(((part / total) * 100).toFixed(1));
}

function pickNilaiKontrakFill(index: number): string {
  if (index === 0) return "var(--chart-1)";
  if (index === 1) return "var(--chart-2)";
  if (index === 2) return "var(--chart-3)";
  return "var(--chart-4)";
}

export function buildNilaiKontrakChartData(params: {
  pekerjaan: DashboardChartPekerjaan[];
  instansiList: DashboardChartInstansi[];
  perusahaanList?: DashboardChartPerusahaan[];
  mode: NilaiKontrakChartMode;
  isMobile: boolean;
}): NilaiKontrakChartDatum[] {
  const {
    pekerjaan,
    instansiList,
    perusahaanList = [],
    mode,
    isMobile,
  } = params;
  const active = pekerjaan.filter((p) => p.status !== "DRAFT");
  const grandTotalNilai = active.reduce(
    (sum, p) => sum + toPositiveNumber(p.nilaiKontrak),
    0
  );
  const maxLen = isMobile ? 16 : 24;

  if (mode === "pekerjaan") {
    return [...active]
      .sort(
        (a, b) =>
          toPositiveNumber(b.nilaiKontrak) - toPositiveNumber(a.nilaiKontrak) ||
          a.nomer.localeCompare(b.nomer)
      )
      .map((p, idx) => {
        const nilaiKontrak = toPositiveNumber(p.nilaiKontrak);
        const totalRab = toPositiveNumber(p.rabNominal);
        return {
          label: truncateLabel(p.namaPekerjaan, isMobile ? 16 : 26),
          fullName: `${p.nomer} — ${p.namaPekerjaan}`,
          nilaiKontrak,
          totalRab,
          selisihRab: totalRab - nilaiKontrak,
          porsiPersen: calcSharePercent(nilaiKontrak, grandTotalNilai),
          count: 1,
          fill: pickNilaiKontrakFill(idx),
        };
      });
  }

  if (mode === "instansi") {
    const instansiById = new Map(instansiList.map((i) => [i.id, i]));
    const map = new Map<
      string,
      { nama: string; totalNilai: number; totalRab: number; count: number }
    >();

    active.forEach((p) => {
      const ins = instansiById.get(p.instansiId);
      const nama = ins?.kode || ins?.nama || "Lainnya";
      const cur = map.get(p.instansiId) ?? {
        nama,
        totalNilai: 0,
        totalRab: 0,
        count: 0,
      };
      cur.totalNilai += toPositiveNumber(p.nilaiKontrak);
      cur.totalRab += toPositiveNumber(p.rabNominal);
      cur.count += 1;
      map.set(p.instansiId, cur);
    });

    return Array.from(map.values())
      .sort((a, b) => b.totalNilai - a.totalNilai || b.count - a.count)
      .map((item, idx) => ({
        label: truncateLabel(item.nama, maxLen),
        fullName: `${item.nama} (${item.count} paket)`,
        nilaiKontrak: item.totalNilai,
        totalRab: item.totalRab,
        selisihRab: item.totalRab - item.totalNilai,
        porsiPersen: calcSharePercent(item.totalNilai, grandTotalNilai),
        count: item.count,
        fill: pickNilaiKontrakFill(idx),
      }));
  }

  const perusahaanById = new Map(perusahaanList.map((p) => [p.id, p]));
  const map = new Map<
    string,
    { nama: string; totalNilai: number; totalRab: number; count: number }
  >();

  active.forEach((p) => {
    const key = p.perusahaanId || "__lainnya__";
    const per = p.perusahaanId ? perusahaanById.get(p.perusahaanId) : undefined;
    const nama = per?.nama || "Lainnya";
    const cur = map.get(key) ?? {
      nama,
      totalNilai: 0,
      totalRab: 0,
      count: 0,
    };
    cur.totalNilai += toPositiveNumber(p.nilaiKontrak);
    cur.totalRab += toPositiveNumber(p.rabNominal);
    cur.count += 1;
    map.set(key, cur);
  });

  return Array.from(map.values())
    .sort((a, b) => b.totalNilai - a.totalNilai || b.count - a.count)
    .map((item, idx) => ({
      label: truncateLabel(item.nama, maxLen),
      fullName: `${item.nama} (${item.count} paket)`,
      nilaiKontrak: item.totalNilai,
      totalRab: item.totalRab,
      selisihRab: item.totalRab - item.totalNilai,
      porsiPersen: calcSharePercent(item.totalNilai, grandTotalNilai),
      count: item.count,
      fill: pickNilaiKontrakFill(idx),
    }));
}

export function buildNilaiKontrakSummary(
  pekerjaan: DashboardChartPekerjaan[]
): NilaiKontrakSummary {
  const active = pekerjaan.filter((p) => p.status !== "DRAFT");
  const dibatalkanCount = active.filter(
    (p) => p.status === "DIBATALKAN"
  ).length;

  const totalNilai = active.reduce(
    (sum, p) => sum + toPositiveNumber(p.nilaiKontrak),
    0
  );
  const totalRab = active.reduce(
    (sum, p) => sum + toPositiveNumber(p.rabNominal),
    0
  );
  const activeCount = active.length;
  const avgNilai = activeCount > 0 ? totalNilai / activeCount : 0;
  const selisihRab = totalRab - totalNilai;
  const efisiensiPersen =
    totalRab > 0 ? Number(((selisihRab / totalRab) * 100).toFixed(1)) : null;

  const kategoriOrder: PekerjaanKategori[] = [
    "PENGADAAN_BARANG_JASA",
    "REHAB_RENOVASI",
  ];
  const kategoriMap = new Map<
    PekerjaanKategori,
    { count: number; totalNilai: number; totalRab: number }
  >(
    kategoriOrder.map((k) => [k, { count: 0, totalNilai: 0, totalRab: 0 }])
  );
  active.forEach((p) => {
    if (!p.kategori) return;
    const entry = kategoriMap.get(p.kategori);
    if (!entry) return;
    entry.count += 1;
    entry.totalNilai += toPositiveNumber(p.nilaiKontrak);
    entry.totalRab += toPositiveNumber(p.rabNominal);
  });

  const byKategori: NilaiKontrakKategoriBreakdown[] = kategoriOrder.map(
    (kategori) => {
      const entry = kategoriMap.get(kategori)!;
      return {
        kategori,
        count: entry.count,
        totalNilai: entry.totalNilai,
        totalRab: entry.totalRab,
        porsiPersen: calcSharePercent(entry.totalNilai, totalNilai),
      };
    }
  );

  const statusOrder: Array<
    Extract<
      PekerjaanStatus,
      "BERJALAN" | "SELESAI" | "TERKENDALA" | "DIBATALKAN"
    >
  > = ["BERJALAN", "SELESAI", "TERKENDALA", "DIBATALKAN"];
  const statusMap = new Map<
    Extract<
      PekerjaanStatus,
      "BERJALAN" | "SELESAI" | "TERKENDALA" | "DIBATALKAN"
    >,
    { count: number; totalNilai: number }
  >(statusOrder.map((s) => [s, { count: 0, totalNilai: 0 }]));

  active.forEach((p) => {
    if (
      p.status !== "BERJALAN" &&
      p.status !== "SELESAI" &&
      p.status !== "TERKENDALA" &&
      p.status !== "DIBATALKAN"
    ) {
      return;
    }
    const entry = statusMap.get(p.status);
    if (!entry) return;
    entry.count += 1;
    entry.totalNilai += toPositiveNumber(p.nilaiKontrak);
  });

  const byStatus: NilaiKontrakStatusBreakdown[] = statusOrder.map((status) => {
    const entry = statusMap.get(status)!;
    return {
      status,
      count: entry.count,
      totalNilai: entry.totalNilai,
      porsiPersen: calcSharePercent(entry.totalNilai, totalNilai),
    };
  });

  const topPekerjaan: NilaiKontrakTopItem[] = [...active]
    .filter((p) => toPositiveNumber(p.nilaiKontrak) > 0)
    .sort(
      (a, b) =>
        toPositiveNumber(b.nilaiKontrak) - toPositiveNumber(a.nilaiKontrak) ||
        a.nomer.localeCompare(b.nomer)
    )
    .slice(0, 5)
    .map((p) => {
      const nilaiKontrak = toPositiveNumber(p.nilaiKontrak);
      return {
        id: p.id,
        nomer: p.nomer,
        namaPekerjaan: p.namaPekerjaan,
        status: p.status,
        nilaiKontrak,
        porsiPersen: calcSharePercent(nilaiKontrak, totalNilai),
      };
    });

  return {
    activeCount,
    dibatalkanCount,
    totalNilai,
    totalRab,
    avgNilai,
    selisihRab,
    efisiensiPersen,
    byKategori,
    byStatus,
    topPekerjaan,
  };
}
