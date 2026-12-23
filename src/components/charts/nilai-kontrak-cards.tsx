"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  buildNilaiKontrakChartData,
  buildNilaiKontrakSummary,
  type DashboardChartInstansi,
  type DashboardChartPekerjaan,
  type DashboardChartPerusahaan,
  type NilaiKontrakChartMode,
} from "@/lib/dashboard-chart-utils";
import {
  formatPersen,
  formatRupiah,
  formatRupiahCompact,
  KATEGORI_META,
  STATUS_META,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const nilaiKontrakConfig = {
  nilaiKontrak: {
    label: "Nilai Kontrak",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

export function NilaiKontrakBarCard({
  pekerjaan,
  instansiList,
  perusahaanList = [],
  className,
}: {
  pekerjaan: DashboardChartPekerjaan[];
  instansiList: DashboardChartInstansi[];
  perusahaanList?: DashboardChartPerusahaan[];
  className?: string;
}) {
  const isMobile = useIsMobile();
  const [mode, setMode] = React.useState<NilaiKontrakChartMode>("perusahaan");

  const summary = React.useMemo(
    () => buildNilaiKontrakSummary(pekerjaan),
    [pekerjaan]
  );

  const data = React.useMemo(
    () =>
      buildNilaiKontrakChartData({
        pekerjaan,
        instansiList,
        perusahaanList,
        mode,
        isMobile,
      }),
    [pekerjaan, instansiList, perusahaanList, mode, isMobile]
  );

  const hasValue = data.length > 0 && summary.totalNilai > 0;
  const chartHeight = Math.max(220, data.length * 40 + 44);
  const isEfisien = summary.selisihRab >= 0;

  return (
    <Card className={cn("col-span-1 flex min-w-0 flex-col lg:col-span-2", className)}>
      <CardHeader className="flex shrink-0 flex-col gap-3 space-y-0 pb-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-0.5">
          <CardTitle className="text-sm font-semibold">Nilai Kontrak</CardTitle>
          <CardDescription className="text-xs">
            Distribusi nilai kontrak (tanpa Draft)
          </CardDescription>
        </div>
        <Tabs
          value={mode}
          onValueChange={(v) => setMode(v as NilaiKontrakChartMode)}
          className="shrink-0"
        >
          <TabsList className="h-7">
            <TabsTrigger value="perusahaan" className="h-5 px-2 text-[11px]">
              Perusahaan
            </TabsTrigger>
            <TabsTrigger value="instansi" className="h-5 px-2 text-[11px]">
              Instansi
            </TabsTrigger>
            <TabsTrigger value="pekerjaan" className="h-5 px-2 text-[11px]">
              Pekerjaan
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 px-3 sm:px-6">
        <div className="grid shrink-0 grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-4">
          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] text-muted-foreground">Total Kontrak</p>
            <p
              className="truncate text-sm font-semibold tabular-nums"
              title={formatRupiah(summary.totalNilai)}
            >
              {formatRupiahCompact(summary.totalNilai)}
            </p>
          </div>

          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] text-muted-foreground">Total RAB</p>
            <p
              className="truncate text-sm font-semibold tabular-nums"
              title={formatRupiah(summary.totalRab)}
            >
              {summary.totalRab > 0 ? formatRupiahCompact(summary.totalRab) : "-"}
            </p>
          </div>

          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] text-muted-foreground">Selisih RAB</p>
            {summary.totalRab > 0 ? (
              <p
                className={cn(
                  "truncate text-sm font-semibold tabular-nums",
                  isEfisien
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-destructive"
                )}
                title={formatRupiah(summary.selisihRab)}
              >
                {isEfisien ? "" : "-"}
                {formatRupiahCompact(Math.abs(summary.selisihRab))}
              </p>
            ) : (
              <p className="text-sm font-semibold text-muted-foreground">-</p>
            )}
          </div>

          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] text-muted-foreground">Rata-rata / Paket</p>
            <p
              className="truncate text-sm font-semibold tabular-nums"
              title={formatRupiah(summary.avgNilai)}
            >
              {summary.activeCount > 0
                ? formatRupiahCompact(summary.avgNilai)
                : "-"}
            </p>
          </div>
        </div>

        <Separator className="shrink-0" />

        {!hasValue ? (
          <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
            Belum ada data nilai kontrak aktif untuk filter ini.
          </div>
        ) : (
          <ChartBody
            data={data}
            mode={mode}
            isMobile={isMobile}
            chartHeight={chartHeight}
          />
        )}
      </CardContent>
    </Card>
  );
}

function ChartBody({
  data,
  mode,
  isMobile,
  chartHeight,
}: {
  data: ReturnType<typeof buildNilaiKontrakChartData>;
  mode: NilaiKontrakChartMode;
  isMobile: boolean;
  chartHeight: number;
}) {
  return (
    <div className="min-w-0">
      <ChartContainer
        config={nilaiKontrakConfig}
        className="aspect-auto w-full min-w-0"
        style={{ height: `${chartHeight}px` }}
      >
        <BarChart
          data={data}
          layout="vertical"
          margin={{
            top: 4,
            right: isMobile ? 68 : 84,
            left: 4,
            bottom: 4,
          }}
        >
          <CartesianGrid horizontal={false} strokeDasharray="3 3" />
          <XAxis
            type="number"
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => formatRupiahCompact(Number(v ?? 0))}
            tick={{ fontSize: isMobile ? 10 : 11 }}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={
              mode === "pekerjaan"
                ? isMobile
                  ? 112
                  : 215
                : mode === "perusahaan"
                  ? isMobile
                    ? 112
                    : 190
                  : isMobile
                    ? 84
                    : 112
            }
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: isMobile ? 10 : 11 }}
          />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.5 }}
            content={
              <ChartTooltipContent
                formatter={(val, _name, item) => {
                  const payload = item?.payload as
                    | ReturnType<typeof buildNilaiKontrakChartData>[number]
                    | undefined;
                  const totalRab = Number(payload?.totalRab ?? 0);
                  const selisihRab = Number(payload?.selisihRab ?? 0);
                  const porsi = Number(payload?.porsiPersen ?? 0);
                  return (
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] font-medium">
                        {payload?.fullName}
                      </span>
                      <span className="font-bold tabular-nums">
                        Kontrak: {formatRupiah(Number(val))}
                      </span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        Porsi:{" "}
                        <span className="font-medium text-foreground">
                          {formatPersen(porsi)}
                        </span>
                      </span>
                      {totalRab > 0 && (
                        <>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            RAB: {formatRupiah(totalRab)}
                          </span>
                          <span
                            className={cn(
                              "text-[11px] font-medium tabular-nums",
                              selisihRab >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-destructive"
                            )}
                          >
                            {selisihRab >= 0 ? "Hemat" : "Lebih"}{" "}
                            {formatRupiah(Math.abs(selisihRab))}
                          </span>
                        </>
                      )}
                    </div>
                  );
                }}
              />
            }
          />
          <Bar
            dataKey="nilaiKontrak"
            radius={[0, 4, 4, 0]}
            barSize={isMobile ? 18 : 22}
          >
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.fill} />
            ))}
            <LabelList
              dataKey="nilaiKontrak"
              position="right"
              formatter={(v: unknown) => formatRupiahCompact(Number(v ?? 0))}
              className="fill-foreground text-[10px] font-semibold tabular-nums sm:text-[11px]"
            />
          </Bar>
        </BarChart>
      </ChartContainer>
    </div>
  );
}

export function NilaiKontrakRincianCard({
  pekerjaan,
  className,
}: {
  pekerjaan: DashboardChartPekerjaan[];
  className?: string;
}) {
  const summary = React.useMemo(
    () => buildNilaiKontrakSummary(pekerjaan),
    [pekerjaan]
  );

  return (
    <Card className={cn("flex min-w-0 flex-col", className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">
          Rincian Nilai Kontrak
        </CardTitle>
        <CardDescription className="text-xs">
          Komposisi nilai kontrak per kategori dan status
        </CardDescription>
      </CardHeader>

      <CardContent className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Per Kategori
          </p>
          {summary.byKategori.map((item) => (
            <Progress
              key={item.kategori}
              value={item.porsiPersen}
              className="gap-1.5 [&_[data-slot=progress-track]]:h-2"
            >
              <div className="flex w-full items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium">
                  {KATEGORI_META[item.kategori].label}
                </span>
                <span
                  className="shrink-0 font-semibold tabular-nums"
                  title={formatRupiah(item.totalNilai)}
                >
                  {formatRupiahCompact(item.totalNilai)}
                </span>
              </div>
              <div className="flex w-full items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>{item.count} paket</span>
                <span>{formatPersen(item.porsiPersen)}</span>
              </div>
            </Progress>
          ))}
        </div>

        <Separator />

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Per Status
          </p>
          <div className="space-y-2">
            {summary.byStatus.map((item) => (
              <div
                key={item.status}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={cn(
                      "size-2 shrink-0 rounded-full",
                      STATUS_META[item.status].dotColor
                    )}
                  />
                  <span className="truncate text-muted-foreground">
                    {STATUS_META[item.status].label}
                  </span>
                  <Badge
                    variant="secondary"
                    className="h-4 px-1.5 text-[10px] tabular-nums"
                  >
                    {item.count}
                  </Badge>
                </div>
                <div className="flex shrink-0 items-center gap-2 tabular-nums">
                  <span
                    className="font-semibold"
                    title={formatRupiah(item.totalNilai)}
                  >
                    {formatRupiahCompact(item.totalNilai)}
                  </span>
                  <span className="w-11 text-right text-[11px] text-muted-foreground">
                    {formatPersen(item.porsiPersen)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
