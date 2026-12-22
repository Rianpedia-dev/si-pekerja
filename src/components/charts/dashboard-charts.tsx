"use client";

import * as React from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatPersen, STATUS_META } from "@/lib/format";
import type { PekerjaanStatus } from "@/types/domain";
import { format, parseISO, isValid } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { cn } from "@/lib/utils";

export type DashboardChartPekerjaan = {
  status: PekerjaanStatus;
  bobotProgres: number;
  masaMulai: string;
  createdAt: string;
  namaPekerjaan: string;
  nomer: string;
  instansiId: string;
};

export type DashboardChartInstansi = {
  id: string;
  nama: string;
  kode?: string;
};

const trafikConfig = {
  jumlah: {
    label: "Pekerjaan",
    color: "var(--chart-1)",
  },
  avgBobot: {
    label: "Bobot (%)",
    color: "var(--chart-4)",
  },
} satisfies ChartConfig;

export function TrafikChartCard({
  pekerjaan,
  selectedYear,
  className,
}: {
  pekerjaan: DashboardChartPekerjaan[];
  selectedYear: string;
  className?: string;
}) {
  const isMobile = useIsMobile();

  const data = React.useMemo(() => {
    const months = Array.from({ length: 12 }, (_, m) => ({
      bulan: format(new Date(2026, m, 1), "MMM", { locale: localeId }),
      jumlah: 0,
      bobotSum: 0,
    }));

    pekerjaan.forEach((p) => {
      const d = parseISO(p.masaMulai || p.createdAt);
      if (!isValid(d)) return;
      if (selectedYear !== "ALL" && String(d.getFullYear()) !== selectedYear) {
        return;
      }
      months[d.getMonth()].jumlah += 1;
      months[d.getMonth()].bobotSum += p.bobotProgres;
    });

    let runningCount = 0;
    let runningBobot = 0;
    return months.map((m) => {
      runningCount += m.jumlah;
      runningBobot += m.bobotSum;
      return {
        bulan: m.bulan,
        jumlah: m.jumlah,
        avgBobot:
          m.jumlah > 0
            ? Number((m.bobotSum / m.jumlah).toFixed(1))
            : runningCount > 0
              ? Number((runningBobot / runningCount).toFixed(1))
              : 0,
      };
    });
  }, [pekerjaan, selectedYear]);

  return (
    <Card className={cn("col-span-1 min-w-0 lg:col-span-2", className)}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1 pb-2 space-y-0">
        <CardTitle className="text-sm font-semibold">
          Trafik &amp; Tren Bobot
        </CardTitle>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: "var(--chart-1)" }}
            />
            Paket
          </span>
          <span className="flex items-center gap-1">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: "var(--chart-4)" }}
            />
            Bobot
          </span>
        </div>
      </CardHeader>
      <CardContent className="px-2 sm:px-6">
        <ChartContainer
          config={trafikConfig}
          className="h-[200px] w-full min-w-0 sm:h-[230px] lg:h-[250px]"
        >
          <ComposedChart
            data={data}
            margin={{
              top: 8,
              right: isMobile ? 2 : 8,
              left: isMobile ? -18 : -12,
              bottom: 0,
            }}
          >
            <defs>
              <linearGradient id="fillTrafik" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-jumlah)"
                  stopOpacity={0.28}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-jumlah)"
                  stopOpacity={0.02}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="bulan"
              tickLine={false}
              axisLine={false}
              tickMargin={6}
              interval={isMobile ? "preserveStartEnd" : 0}
              tick={{ fontSize: isMobile ? 10 : 11 }}
            />
            <YAxis
              yAxisId="left"
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={isMobile ? 24 : 28}
              tick={{ fontSize: isMobile ? 10 : 11 }}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={[0, 100]}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `${v}%`}
              width={isMobile ? 32 : 38}
              tick={{ fontSize: isMobile ? 10 : 11 }}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="jumlah"
              stroke="var(--color-jumlah)"
              strokeWidth={2}
              fill="url(#fillTrafik)"
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="avgBobot"
              stroke="var(--color-avgBobot)"
              strokeWidth={2}
              dot={{ r: isMobile ? 2 : 2.5 }}
            />
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

const statusChartConfig = {
  value: { label: "Jumlah" },
  BERJALAN: { label: "Berjalan", color: STATUS_META.BERJALAN.chartColor },
  SELESAI: { label: "Selesai", color: STATUS_META.SELESAI.chartColor },
  TERKENDALA: { label: "Terkendala", color: STATUS_META.TERKENDALA.chartColor },
  DRAFT: { label: "Draft", color: STATUS_META.DRAFT.chartColor },
  DIBATALKAN: { label: "Dibatalkan", color: STATUS_META.DIBATALKAN.chartColor },
} satisfies ChartConfig;

export function StatusDonutCard({
  pekerjaan,
  className,
}: {
  pekerjaan: DashboardChartPekerjaan[];
  className?: string;
}) {
  const isMobile = useIsMobile();

  const data = React.useMemo(() => {
    const counts: Record<PekerjaanStatus, number> = {
      BERJALAN: 0,
      SELESAI: 0,
      TERKENDALA: 0,
      DRAFT: 0,
      DIBATALKAN: 0,
    };
    pekerjaan.forEach((p) => {
      counts[p.status] = (counts[p.status] ?? 0) + 1;
    });
    return (Object.keys(counts) as PekerjaanStatus[])
      .map((status) => ({
        status,
        name: STATUS_META[status].label,
        value: counts[status],
        fill: STATUS_META[status].chartColor,
      }))
      .filter((d) => d.value > 0);
  }, [pekerjaan]);

  return (
    <Card className={cn("flex min-w-0 flex-col", className)}>
      <CardHeader className="pb-1">
        <CardTitle className="text-sm font-semibold">Status Pekerjaan</CardTitle>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div className="relative min-w-0">
          <ChartContainer
            config={statusChartConfig}
            className="h-[180px] w-full min-w-0 sm:h-[190px]"
          >
            <PieChart>
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent hideLabel />}
              />
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={isMobile ? 44 : 52}
                outerRadius={isMobile ? 66 : 76}
                paddingAngle={2}
                strokeWidth={2}
              >
                {data.map((entry) => (
                  <Cell key={entry.status} fill={entry.fill} />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl sm:text-2xl font-bold">
              {pekerjaan.length}
            </span>
            <span className="text-[10px] text-muted-foreground">Total</span>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-[11px]">
          {data.map((item) => (
            <span
              key={item.status}
              className="inline-flex max-w-full items-center gap-1.5"
            >
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: item.fill }}
              />
              <span className="text-muted-foreground">{item.name}</span>
              <span className="font-semibold text-foreground">{item.value}</span>
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

const bobotBarConfig = {
  bobot: {
    label: "Bobot (%)",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

export function BobotProgresBarCard({
  pekerjaan,
  instansiList,
  className,
}: {
  pekerjaan: DashboardChartPekerjaan[];
  instansiList: DashboardChartInstansi[];
  className?: string;
}) {
  const isMobile = useIsMobile();
  const [mode, setMode] = React.useState<"pekerjaan" | "instansi">("pekerjaan");

  const data = React.useMemo(() => {
    const maxLen = isMobile ? 16 : 26;
    if (mode === "pekerjaan") {
      return [...pekerjaan]
        .filter((p) => p.status !== "DIBATALKAN")
        .sort((a, b) => b.bobotProgres - a.bobotProgres)
        .slice(0, 7)
        .map((p) => ({
          label:
            p.namaPekerjaan.length > maxLen
              ? `${p.namaPekerjaan.slice(0, maxLen)}…`
              : p.namaPekerjaan,
          fullName: `${p.nomer} — ${p.namaPekerjaan}`,
          bobot: Number(p.bobotProgres.toFixed(1)),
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

    const map = new Map<string, { nama: string; sum: number; count: number }>();
    pekerjaan
      .filter((p) => p.status !== "DIBATALKAN")
      .forEach((p) => {
        const ins = instansiList.find((i) => i.id === p.instansiId);
        const nama = ins?.kode || ins?.nama || "Lainnya";
        const cur = map.get(p.instansiId) ?? { nama, sum: 0, count: 0 };
        cur.sum += p.bobotProgres;
        cur.count += 1;
        map.set(p.instansiId, cur);
      });

    return Array.from(map.values())
      .map((item) => {
        const avg = item.count > 0 ? item.sum / item.count : 0;
        return {
          label: item.nama,
          fullName: `${item.nama} (${item.count} paket)`,
          bobot: Number(avg.toFixed(1)),
          fill:
            avg >= 80
              ? "var(--chart-4)"
              : avg >= 50
                ? "var(--chart-2)"
                : "var(--chart-1)",
        };
      })
      .sort((a, b) => b.bobot - a.bobot);
  }, [pekerjaan, instansiList, mode, isMobile]);

  return (
    <Card className={cn("col-span-1 min-w-0 lg:col-span-2", className)}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1 pb-2 space-y-0">
        <CardTitle className="text-sm font-semibold">Bobot Progres</CardTitle>
        <Tabs
          value={mode}
          onValueChange={(v) => setMode(v as "pekerjaan" | "instansi")}
        >
          <TabsList className="h-7">
            <TabsTrigger value="pekerjaan" className="text-[11px] px-2 h-5">
              Pekerjaan
            </TabsTrigger>
            <TabsTrigger value="instansi" className="text-[11px] px-2 h-5">
              Instansi
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent className="min-w-0 px-2 sm:px-6">
        {data.length === 0 ? (
          <div className="flex h-[200px] items-center justify-center text-xs text-muted-foreground sm:h-[230px] lg:h-[250px]">
            Tidak ada data.
          </div>
        ) : (
          <ChartContainer
            config={bobotBarConfig}
            className="h-[200px] w-full min-w-0 sm:h-[230px] lg:h-[250px]"
          >
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 2, right: isMobile ? 12 : 20, left: 4, bottom: 2 }}
            >
              <CartesianGrid horizontal={false} strokeDasharray="3 3" />
              <XAxis
                type="number"
                domain={[0, 100]}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: isMobile ? 10 : 11 }}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={
                  mode === "pekerjaan"
                    ? isMobile
                      ? 108
                      : 162
                    : isMobile
                      ? 78
                      : 90
                }
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: isMobile ? 10 : 11 }}
              />
              <ChartTooltip
                cursor={{ fill: "var(--muted)", opacity: 0.5 }}
                content={
                  <ChartTooltipContent
                    formatter={(val, _name, item) => (
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[11px] font-medium">
                          {item?.payload?.fullName}
                        </span>
                        <span className="font-bold">
                          {formatPersen(Number(val))}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <Bar
                dataKey="bobot"
                radius={[0, 4, 4, 0]}
                barSize={isMobile ? 15 : 18}
              >
                {data.map((entry, idx) => (
                  <Cell key={idx} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
